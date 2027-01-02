import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { calculateOrder } from '../src/index.js';

const products = [
  { id: 'AB-01', name: 'Everyday Abaya', price: 70.05, colors: ['Black', 'Stone'], sizes: ['S', 'M'] },
  { id: 'AB-02', name: 'Occasion Abaya', price: 75, colors: ['Ivory'], sizes: ['M', 'L'] }
];
const catalogue = JSON.parse(readFileSync(new URL('../../../products.json', import.meta.url), 'utf8'));

const shipping = {
  name: 'Test Customer',
  email: 'buyer@example.com',
  address: '1 Test Street',
  city: 'London',
  postcode: 'SW1A 1AA',
  country: 'GB'
};

function payload(items) {
  return { items, shipping };
}

function mockD1() {
  const orders = new Map();
  const requests = new Map();
  return {
    orders,
    prepare(sql) {
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes('WHERE request_id = ?')) {
                const row = requests.get(values[0]);
                return row && { ...row };
              }
              if (sql.includes('WHERE paypal_order_id = ?')) {
                const row = orders.get(values[0]);
                return row && { ...row };
              }
            },
            async run() {
              if (sql.includes('INSERT OR IGNORE')) {
                if (!requests.has(values[1])) {
                  const row = {
                    order_key: values[0],
                    request_id: values[1],
                    request_fingerprint: values[2],
                    status: 'creating',
                    amount_gbp_pence: values[3],
                    shipping_gbp_pence: values[4],
                    customer_name: values[5],
                    customer_email: values[6],
                    shipping_json: values[7],
                    items_json: values[8],
                    paypal_order_id: null,
                    capture_id: null,
                    created_at: new Date().toISOString().slice(0, 19).replace('T', ' ')
                  };
                  requests.set(values[1], row);
                }
              } else if (sql.includes("SET paypal_order_id = ?")) {
                const row = requests.get(values[1]);
                if (row.status === 'creating') {
                  row.paypal_order_id = values[0];
                  row.status = 'created';
                  orders.set(values[0], row);
                }
              } else if (sql.includes("SET status = 'paid'")) {
                const row = orders.get(values[1]);
                row.status = 'paid';
                row.capture_id = values[0];
                row.paid_at = 'test';
              }
              return { success: true };
            }
          };
        }
      };
    }
  };
}

test('calculates catalogue prices and UK delivery below the free-delivery threshold', () => {
  const order = calculateOrder(payload([
    { id: 'AB-01', color: 'Black', size: 'S', qty: 1 }
  ]), products);
  assert.equal(order.subtotalPence, 7005);
  assert.equal(order.shippingPence, 495);
  assert.equal(order.totalPence, 7500);
});

test('uses complimentary delivery at the £75 threshold and combines duplicate variants', () => {
  const order = calculateOrder(payload([
    { id: 'AB-02', color: 'Ivory', size: 'M', qty: 1 },
    { id: 'AB-02', color: 'Ivory', size: 'M', qty: 2 }
  ]), products);
  assert.equal(order.items.length, 1);
  assert.equal(order.items[0].quantity, 3);
  assert.equal(order.subtotalPence, 22500);
  assert.equal(order.shippingPence, 0);
  assert.equal(order.totalPence, 22500);
});

test('rejects unknown products, unavailable variants and invalid quantities', () => {
  for (const item of [
    { id: 'missing', color: 'Black', size: 'S', qty: 1 },
    { id: 'AB-01', color: 'Gold', size: 'S', qty: 1 },
    { id: 'AB-01', color: 'Black', size: 'XS', qty: 1 },
    { id: 'AB-01', color: 'Black', size: 'S', qty: 0 },
    { id: 'AB-01', color: 'Black', size: 'S', qty: 100 }
  ]) {
    assert.throws(() => calculateOrder(payload([item]), products));
  }
});

test('rejects invalid contact information and non-UK delivery', () => {
  assert.throws(() => calculateOrder({
    ...payload([{ id: 'AB-01', color: 'Black', size: 'S', qty: 1 }]),
    shipping: { ...shipping, email: 'not-an-email' }
  }, products), /Email address/);
  assert.throws(() => calculateOrder({
    ...payload([{ id: 'AB-01', color: 'Black', size: 'S', qty: 1 }]),
    shipping: { ...shipping, country: 'US' }
  }, products), /UK delivery/);
});

test('rejects an empty bag and invalid catalogue prices', () => {
  assert.throws(() => calculateOrder(payload([]), products), /bag is empty/);
  assert.throws(() => calculateOrder(payload([
    { id: 'AB-01', color: 'Black', size: 'S', qty: 1 }
  ]), [{ ...products[0], price: 0 }]), /price is unavailable/);
});

test('all published products have valid prices and selectable colour/size variants', () => {
  assert.equal(catalogue.length, 42);
  assert.equal(catalogue.filter(product => product.cat === 'Wide Tops').length, 17);
  for (const product of catalogue) {
    assert.ok(Number(product.price) > 0, `${product.id} has a positive GBP price`);
    assert.ok(Array.isArray(product.colors) && product.colors.length, `${product.id} has colours`);
    assert.ok(Array.isArray(product.sizes) && product.sizes.length, `${product.id} has sizes`);
    assert.doesNotThrow(() => calculateOrder(payload([{
      id: product.id,
      color: product.colors[0],
      size: product.sizes[0],
      qty: 1
    }]), catalogue), product.id);
  }
});

test('exposes Sandbox configuration only for an allowed storefront origin', async () => {
  const env = {
    PAYPAL_ENV: 'sandbox',
    PAYPAL_CLIENT_ID: 'public-sandbox-id',
    ALLOWED_ORIGINS: 'https://wardacollection.com'
  };
  const allowed = await worker.fetch(new Request('https://worker.test/api/paypal/config', {
    headers: { Origin: 'https://wardacollection.com' }
  }), env);
  assert.equal(allowed.status, 200);
  assert.equal((await allowed.json()).sandbox, true);
  assert.equal(allowed.headers.get('Access-Control-Allow-Origin'), 'https://wardacollection.com');

  const blocked = await worker.fetch(new Request('https://worker.test/api/paypal/config', {
    headers: { Origin: 'https://example.com' }
  }), env);
  assert.equal(blocked.status, 403);

  const live = await worker.fetch(new Request('https://worker.test/api/paypal/config', {
    headers: { Origin: 'https://wardacollection.com' }
  }), { ...env, PAYPAL_ENV: 'live' });
  assert.equal(live.status, 503);
});

test('creates idempotent orders and marks paid only after matching PayPal capture verification', async () => {
  const originalFetch = globalThis.fetch;
  const DB = mockD1();
  const requestId = '4ec0b670-fcd9-4cd0-8d7f-97b021c97d04';
  const product = catalogue[0];
  const paypalOrderId = 'TESTORDER123456';
  const expectedTotal = Number(product.price) * 100 >= 7500
    ? (Number(product.price) * 100).toFixed(0)
    : (Number(product.price) * 100 + 495).toFixed(0);
  let createCalls = 0;
  let captureCalls = 0;
  let providerOrder;
  let mismatchedOrder = false;

  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    if (url === 'https://wardacollection.com/products.json') {
      return Response.json(catalogue);
    }
    if (url.endsWith('/v1/oauth2/token')) return Response.json({ access_token: 'sandbox-token' });
    if (url.endsWith('/v2/checkout/orders') && init.method === 'POST') {
      createCalls += 1;
      const submitted = JSON.parse(init.body);
      assert.equal(submitted.purchase_units[0].amount.value, (Number(expectedTotal) / 100).toFixed(2));
      assert.equal(init.headers['PayPal-Request-Id'], requestId);
      providerOrder = {
        id: paypalOrderId,
        status: 'CREATED',
        purchase_units: [{
          custom_id: requestId,
          amount: submitted.purchase_units[0].amount
        }]
      };
      return Response.json({ id: paypalOrderId, status: 'CREATED' });
    }
    if (url.endsWith(`/v2/checkout/orders/${paypalOrderId}/capture`)) {
      captureCalls += 1;
      providerOrder.status = 'COMPLETED';
      providerOrder.purchase_units[0].payments = {
        captures: [{
          id: 'TESTCAPTURE123',
          status: 'COMPLETED',
          amount: { currency_code: 'GBP', value: (Number(expectedTotal) / 100).toFixed(2) }
        }]
      };
      return Response.json({ status: 'COMPLETED' });
    }
    if (url.endsWith(`/v2/checkout/orders/${paypalOrderId}`)) {
      return Response.json({
        ...providerOrder,
        status: providerOrder.status === 'COMPLETED' ? 'COMPLETED' : 'APPROVED',
        purchase_units: mismatchedOrder ? [{
          ...providerOrder.purchase_units[0],
          amount: { currency_code: 'GBP', value: '0.01' }
        }] : providerOrder.purchase_units
      });
    }
    throw new Error(`Unexpected mocked request: ${url}`);
  };

  const env = {
    DB,
    PAYPAL_ENV: 'sandbox',
    PAYPAL_CLIENT_ID: 'sandbox-client',
    PAYPAL_CLIENT_SECRET: 'fake-test-secret',
    CATALOG_URL: 'https://wardacollection.com/products.json',
    ALLOWED_ORIGINS: 'https://wardacollection.com'
  };
  const request = body => new Request('https://worker.test/api/paypal/orders', {
    method: 'POST',
    headers: { Origin: 'https://wardacollection.com', 'Content-Type': 'application/json' },
    body: JSON.stringify(body)
  });
  const items = [{
    id: product.id,
    qty: 1,
    color: product.colors[0],
    size: product.sizes[0],
    price: 0
  }];
  const orderBody = { ...payload(items), requestId, expectedTotalPence: Number(expectedTotal) };

  try {
    const created = await worker.fetch(request(orderBody), env);
    assert.equal(created.status, 200);
    assert.equal((await created.json()).id, paypalOrderId);

    const retry = await worker.fetch(request(orderBody), env);
    assert.equal(retry.status, 200);
    assert.equal(createCalls, 1);

    const changed = await worker.fetch(request({
      ...orderBody,
      items: [{ ...items[0], qty: 2 }],
      expectedTotalPence: Number(expectedTotal) * 2
    }), env);
    assert.equal(changed.status, 409);

    const wrongTotal = await worker.fetch(request({ ...orderBody, expectedTotalPence: 1 }), env);
    assert.equal(wrongTotal.status, 409);

    const captureRequest = () => new Request(
      `https://worker.test/api/paypal/orders/${paypalOrderId}/capture`,
      { method: 'POST', headers: { Origin: 'https://wardacollection.com' } }
    );
    mismatchedOrder = true;
    const mismatch = await worker.fetch(captureRequest(), env);
    assert.equal(mismatch.status, 400);
    assert.equal(captureCalls, 0);
    assert.equal(DB.orders.get(paypalOrderId).status, 'created');
    mismatchedOrder = false;

    const paid = await worker.fetch(captureRequest(), env);
    assert.equal(paid.status, 200);
    assert.equal((await paid.json()).paid, true);
    const paidRetry = await worker.fetch(captureRequest(), env);
    assert.equal(paidRetry.status, 200);
    assert.equal((await paidRetry.json()).paid, true);
    assert.equal(captureCalls, 1);
    assert.equal(DB.orders.get(paypalOrderId).status, 'paid');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
