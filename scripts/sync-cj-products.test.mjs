import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buildUpdatedProduct, getVariantMappings } from './sync-cj-products.mjs';

const config = JSON.parse(await readFile(new URL('../cj-sync-config.json', import.meta.url)));
const products = JSON.parse(await readFile(new URL('../products.json', import.meta.url)));

test('existing scarf maps every colour to its one size', () => {
  const scarf = products.find((product) => product.id === 'SS-10');
  const mappings = getVariantMappings(config.products[0], scarf);
  assert.equal(mappings.length, scarf.colors.length);
  assert.ok(mappings.every((mapping) => mapping.wardaSize === scarf.sizes[0]));
});

test('multi-size products require a distinct SKU for every colour and size', () => {
  const product = { colors: ['Black', 'Ivory'], sizes: ['S', 'M'] };
  const cfg = {
    id: 'TEST',
    cj: {
      variantsByColorAndSize: {
        Black: { S: 'black-s', M: 'black-m' },
        Ivory: { S: 'ivory-s', M: 'ivory-m' },
      },
    },
  };
  assert.equal(getVariantMappings(cfg, product).length, 4);
  const missing = structuredClone(cfg);
  delete missing.cj.variantsByColorAndSize.Ivory.M;
  assert.throws(() => getVariantMappings(missing, product), /missing CJ SKU/);
  const duplicate = structuredClone(cfg);
  duplicate.cj.variantsByColorAndSize.Ivory.M = 'black-s';
  assert.throws(() => getVariantMappings(duplicate, product), /duplicate CJ variant SKU/);
  assert.throws(() => getVariantMappings({
    id: 'TEST', cj: { variantsByColor: { Black: 'black', Ivory: 'ivory' } },
  }, product), /requires one size/);
});

test('verification does not change existing catalogue content or retail prices', () => {
  const scarf = products.find((product) => product.id === 'SS-10');
  const updated = buildUpdatedProduct(scarf, config.products[0], {
    allColorsMatched: true,
    matches: [{ wardaColor: scarf.colors[0], variantImage: 'https://cf.cjdropshipping.com/new.jpg' }],
  }, '2027-01-02');
  for (const key of ['name', 'cat', 'price', 'priceGbp', 'img', 'colors', 'sizes', 'desc', 'fabric', 'colorImages']) {
    assert.deepEqual(updated[key], scarf[key], `${key} should remain unchanged`);
  }
});

test('dry run verifies variants without writing catalogue or report and fails on unmatched SKUs', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'warda-cj-test-'));
  const script = fileURLToPath(new URL('./sync-cj-products.mjs', import.meta.url));
  const scarf = products.find((product) => product.id === 'SS-10');
  const cfg = { products: [config.products[0]] };
  const productText = JSON.stringify([scarf]);
  const reportText = '{"existing":true}\n';
  const skus = Object.values(cfg.products[0].cj.variantsByColor);
  const mock = `
    globalThis.fetch = async (url) => {
      if (url.endsWith('/authentication/getAccessToken'))
        return Response.json({ result: true, data: { accessToken: 'test-token' } });
      if (url.includes('/product/query?'))
        return Response.json({ result: true, data: { variants: ${JSON.stringify(skus)}.map(
          (sku, index) => ({ variantSku: sku, vid: index === 0 && process.env.MISSING_VID ? null : 'test-vid-' + index })
        ) } });
      throw new Error('Unexpected mocked CJ request');
    };
  `;
  const loader = `data:text/javascript,${encodeURIComponent(mock)}`;
  try {
    await writeFile(join(dir, 'products.json'), productText);
    await writeFile(join(dir, 'cj-sync-config.json'), JSON.stringify(cfg));
    await writeFile(join(dir, 'cj-verification.json'), reportText);
    const run = (missing) => spawnSync(process.execPath, ['--import', loader, script, '--dry-run'], {
      cwd: dir,
      env: { ...process.env, CJ_API_KEY: 'test-key', ...(missing ? { MISSING_VID: '1' } : {}) },
      encoding: 'utf8',
    });
    const ok = run(false);
    assert.equal(ok.status, 0, ok.stderr);
    assert.match(ok.stdout, /"allProductsMatched": true/);
    const failed = run(true);
    assert.equal(failed.status, 1, failed.stderr);
    assert.match(failed.stdout, /"allProductsMatched": false/);
    assert.equal(await readFile(join(dir, 'products.json'), 'utf8'), productText);
    assert.equal(await readFile(join(dir, 'cj-verification.json'), 'utf8'), reportText);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
