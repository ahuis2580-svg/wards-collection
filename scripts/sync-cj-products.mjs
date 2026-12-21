// Scheduled CJdropshipping -> Warda Collection products.json sync & SKU verification.
// Zero dependencies (Node 20+). Reads CJ_API_KEY strictly from environment secrets.
// Never writes API keys, tokens, or CJ wholesale costs into the repository.

import fs from 'node:fs/promises';
import path from 'node:path';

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
    return parsed.protocol === 'https:' && parsed.hostname.endsWith('cjdropshipping.com');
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

function buildUpdatedProduct(existing, cfg, verification, syncedAt) {
  const colors = Object.keys(cfg.cj.variantsByColor);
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

    const matches = Object.entries(cfg.cj?.variantsByColor || {}).map(
      ([wardaColor, expectedSku]) => {
        const found = variants.find(
          (v) =>
            String(v?.variantSku || '').trim().toLowerCase() ===
            String(expectedSku).trim().toLowerCase()
        );
        return {
          wardaColor,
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

main().catch((err) => {
  console.error('CJ_SYNC_ERROR:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});

