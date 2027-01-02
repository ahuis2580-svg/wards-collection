// Scheduled CJdropshipping -> Warda Collection products.json sync & SKU verification.
// Zero dependencies (Node 20+). Reads CJ_API_KEY strictly from environment secrets.
// Never writes API keys, tokens, or CJ wholesale costs into the repository.

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CJ_API_BASE = 'https://developers.cjdropshipping.com/api2.0/v1';
const CONFIG_PATH = path.resolve('cj-sync-config.json');
const PRODUCTS_PATH = path.resolve('products.json');
const REPORT_PATH = path.resolve('cj-verification.json');
const DRY_RUN = process.argv.includes('--dry-run');

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function isSafeCjImageUrl(url) {
  if (typeof url !== 'string') return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' &&
      (parsed.hostname === 'cjdropshipping.com' || parsed.hostname.endsWith('.cjdropshipping.com'));
  } catch {
    return false;
  }
}

async function getAccessToken(apiKey) {
  const res = await fetch(`${CJ_API_BASE}/authentication/getAccessToken`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ apiKey }),
  });
  const data = await res.json().catch(() => null);
  const token = data?.data?.accessToken;
  if (!res.ok || !data?.result || !token) {
    throw new Error(data?.message || `CJ auth failed (HTTP ${res.status})`);
  }
  return token;
}

async function fetchProductVariants(accessToken, productSku, productId) {
  let variants = [];

  if (productSku) {
    const res = await fetch(
      `${CJ_API_BASE}/product/query?productSku=${encodeURIComponent(productSku)}`,
      { method: 'GET', headers: { 'CJ-Access-Token': accessToken } }
    );
    const data = await res.json().catch(() => null);
    if (res.ok && data?.result && Array.isArray(data?.data?.variants)) {
      variants = data.data.variants;
    }
  }

  if (variants.length === 0 && productId) {
    await sleep(1200);
    const res = await fetch(
      `${CJ_API_BASE}/product/variant/query?pid=${encodeURIComponent(productId)}`,
      { method: 'GET', headers: { 'CJ-Access-Token': accessToken } }
    );
    const data = await res.json().catch(() => null);
    if (res.ok && data?.result && Array.isArray(data?.data)) {
      variants = data.data;
    }
  }

  return variants;
}

export function getVariantMappings(cfg, existing) {
  const colors = existing?.colors || Object.keys(cfg.cj?.variantsByColorAndSize || cfg.cj?.variantsByColor || {});
  const sizes = existing?.sizes || cfg.sizes;
  if (!Array.isArray(colors) || !colors.length || !Array.isArray(sizes) || !sizes.length) {
    throw new Error(`${cfg.id}: product colours and sizes are required.`);
  }
  const bySize = cfg.cj?.variantsByColorAndSize;
  const byColor = cfg.cj?.variantsByColor;
  if (bySize && byColor) throw new Error(`${cfg.id}: use only one variant mapping format.`);
  if (!bySize && (!byColor || sizes.length !== 1)) {
    throw new Error(`${cfg.id}: map each colour and size separately; colour-only mapping requires one size.`);
  }
  const mappings = [];
  const used = new Set();
  for (const color of colors) {
    for (const size of sizes) {
      const sku = bySize ? bySize[color]?.[size] : byColor[color];
      if (typeof sku !== 'string' || !sku.trim()) {
        throw new Error(`${cfg.id}: missing CJ SKU for ${color}, size ${size}.`);
      }
      const key = sku.trim().toLowerCase();
      if (used.has(key)) throw new Error(`${cfg.id}: duplicate CJ variant SKU for ${color}, size ${size}.`);
      used.add(key);
      mappings.push({ wardaColor: color, wardaSize: size, expectedSku: sku.trim() });
    }
  }
  return mappings;
}

export function buildUpdatedProduct(existing, cfg, verification, syncedAt) {
  if (existing) {
    return {
      ...existing,
      cjVerified: verification.allColorsMatched,
      cjProductSku: cfg.cj.productSku,
      cjProductId: cfg.cj.productId,
      cjSyncedAt: syncedAt,
    };
  }
  const colors = Object.keys(cfg.cj.variantsByColorAndSize || cfg.cj.variantsByColor);
  const colorImages = {};

  for (const color of colors) {
    const matchInfo = verification.matches.find((m) => m.wardaColor === color);
    const fallbackImg =
      cfg.fallbackImages?.[color] ||
      existing?.colorImages?.[color] ||
      existing?.img ||
      '';
    colorImages[color] = isSafeCjImageUrl(matchInfo?.variantImage)
      ? matchInfo.variantImage
      : fallbackImg;
  }

  const primaryImg = colorImages[colors[0]] || existing?.img || '';

  return {
    ...(existing || {}),
    id: cfg.id,
    name: existing?.name || cfg.name,
    cat: existing?.cat || cfg.cat,
    price: Number(existing?.price ?? cfg.price),
    priceGbp: Number(existing?.priceGbp ?? cfg.priceGbp ?? cfg.price),
    img: primaryImg,
    colors,
    sizes: existing?.sizes || cfg.sizes,
    desc: existing?.desc || cfg.desc,
    fabric: existing?.fabric || cfg.fabric,
    colorImages,
    cjVerified: verification.allColorsMatched,
    cjProductSku: cfg.cj.productSku,
    cjProductId: cfg.cj.productId,
    cjSyncedAt: syncedAt,
  };
}

async function main() {
  const apiKey = String(process.env.CJ_API_KEY || '').trim();
  if (!apiKey) {
    console.error('Missing CJ_API_KEY environment secret. Aborting without modifying products.json.');
    process.exit(1);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, 'utf8'));
  const products = JSON.parse(await fs.readFile(PRODUCTS_PATH, 'utf8'));
  if (!Array.isArray(products)) {
    throw new Error('products.json must be a JSON array.');
  }

  const configuredProducts = Array.isArray(config.products) ? config.products : [];
  if (configuredProducts.length === 0) {
    console.log('No CJ products configured in cj-sync-config.json.');
    return;
  }
  const ids = new Set();
  for (const cfg of configuredProducts) {
    if (!cfg.id || ids.has(cfg.id)) throw new Error('Configured products must have unique Warda IDs.');
    ids.add(cfg.id);
    if (!cfg.cj?.productSku && !cfg.cj?.productId) throw new Error(`${cfg.id}: CJ product SKU or ID is required.`);
    const existing = products.find((product) => product.id === cfg.id);
    if (!existing && (typeof cfg.price !== 'number' || !Number.isFinite(cfg.price) || cfg.price <= 0 ||
      typeof cfg.name !== 'string' || !cfg.name.trim() || typeof cfg.cat !== 'string' || !cfg.cat.trim())) {
      throw new Error(`${cfg.id}: a new product requires an explicit name, category and positive retail price.`);
    }
    getVariantMappings(cfg, existing);
  }

  const syncedAt = new Date().toISOString().slice(0, 10);
  const accessToken = await getAccessToken(apiKey);
  const reportProducts = [];
  const updatedList = [...products];
  let allMatched = true;
  let productsChanged = false;

  for (let i = 0; i < configuredProducts.length; i++) {
    const cfg = configuredProducts[i];
    if (i > 0) await sleep(1200);

    const variants = await fetchProductVariants(
      accessToken,
      cfg.cj?.productSku || '',
      cfg.cj?.productId || ''
    );

    const existing = updatedList.find((product) => product.id === cfg.id);
    const matches = getVariantMappings(cfg, existing).map(
      ({ wardaColor, wardaSize, expectedSku }) => {
        const found = variants.find(
          (v) =>
            String(v?.variantSku || '').trim().toLowerCase() ===
            String(expectedSku).trim().toLowerCase()
        );
        return {
          wardaColor,
          wardaSize,
          expectedSku,
          matched: Boolean(found),
          hasVid: Boolean(found?.vid),
          variantName: found?.variantNameEn || found?.variantName || null,
          variantImage: found?.variantImage || null,
        };
      }
    );

    const productAllMatched = matches.length > 0 && matches.every((m) => m.matched && m.hasVid);
    if (!productAllMatched) allMatched = false;

    const productReport = {
      id: cfg.id,
      productId: cfg.cj?.productId || '',
      productSku: cfg.cj?.productSku || '',
      totalVariantsOnCj: variants.length,
      allColorsMatched: productAllMatched,
      matches: matches.map(({ variantImage, ...publicFields }) => publicFields),
    };
    reportProducts.push(productReport);

    if (productAllMatched) {
      const idx = updatedList.findIndex((p) => p.id === cfg.id);
      const existing = idx >= 0 ? updatedList[idx] : null;
      const merged = buildUpdatedProduct(existing, cfg, { ...productReport, matches }, syncedAt);
      const existingComparable = existing ? { ...existing, cjSyncedAt: '' } : null;
      const mergedComparable = { ...merged, cjSyncedAt: '' };
      if (JSON.stringify(existingComparable) !== JSON.stringify(mergedComparable)) {
        if (idx >= 0) updatedList[idx] = merged;
        else updatedList.push(merged);
        productsChanged = true;
      }
    }
  }

  const report = {
    ok: allMatched,
    allProductsMatched: allMatched,
    lastCheckedDate: syncedAt,
    productsChecked: reportProducts.length,
    products: reportProducts,
  };

  if (DRY_RUN) {
    console.log('DRY RUN REPORT:\n' + JSON.stringify(report, null, 2));
    if (!allMatched) process.exitCode = 1;
    return;
  }

  await fs.writeFile(REPORT_PATH, JSON.stringify(report, null, 2) + '\n', 'utf8');

  if (!allMatched) {
    console.error(
      'One or more CJ SKUs failed verification. products.json was left untouched for safety.'
    );
    process.exit(1);
  }

  if (productsChanged) {
    await fs.writeFile(PRODUCTS_PATH, JSON.stringify(updatedList, null, 2) + '\n', 'utf8');
    console.log(`CJ sync verified and updated ${reportProducts.length} product(s) cleanly.`);
  } else {
    console.log(`CJ verification passed (${reportProducts.length} product(s)); products.json unchanged.`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error('CJ_SYNC_ERROR:', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}

