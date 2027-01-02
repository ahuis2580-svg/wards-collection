const MAX_QUANTITY = 99;
const FREE_DELIVERY_THRESHOLD_PENCE = 7500;
const UK_DELIVERY_PENCE = 495;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_BODY_BYTES = 16_384;
const MAX_CREATE_RETRY_AGE_MS = 60 * 60 * 1000;

function validationError(message) {
  return Object.assign(new Error(message), { status: 400 });
}

function requireRecentReservation(record) {
  const createdAt = Date.parse(`${record.created_at.replace(' ', 'T')}Z`);
  if (!Number.isFinite(createdAt) || Date.now() - createdAt > MAX_CREATE_RETRY_AGE_MS) {
    throw Object.assign(new Error('This checkout attempt cannot be safely resumed. Contact support before starting another payment.'), { status: 409 });
  }
}

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', ...headers }
  });
}

function asPence(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) throw new Error('A product price is unavailable.');
  const pence = Math.round(amount * 100);
  if (Math.abs(amount * 100 - pence) > 0.0001) throw new Error('A product price is invalid.');
  return pence;
}

function requiredText(value, label, maxLength) {
  if (typeof value !== 'string') throw validationError(`${label} is required.`);
  const text = value.trim();
  if (!text || text.length > maxLength) throw validationError(`${label} is invalid.`);
  return text;
}

export function calculateOrder(body, products) {
  if (!body || typeof body !== 'object' || !Array.isArray(body.items) || !body.items.length) {
    throw validationError('Your shopping bag is empty.');
  }
  if (body.items.length > 50) throw validationError('Your shopping bag has too many items.');

  const shipping = body.shipping || {};
  const customer = {
    name: requiredText(shipping.name, 'Full name', 100),
    email: requiredText(shipping.email, 'Email address', 254).toLowerCase(),
    address: requiredText(shipping.address, 'Address', 200),
    city: requiredText(shipping.city, 'Town or city', 100),
    postcode: requiredText(shipping.postcode, 'Postcode', 20),
    country: shipping.country
  };
  if (!EMAIL_PATTERN.test(customer.email)) throw validationError('Email address is invalid.');
  if (customer.country !== 'GB') throw validationError('Only UK delivery is currently available.');

  const byId = new Map(products.map(product => [String(product.id), product]));
  const quantitiesByVariant = new Map();
  for (const requested of body.items) {
    const product = byId.get(String(requested?.id || ''));
    const quantity = Number(requested?.qty);
    if (!product || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw validationError('A product or quantity in your bag is invalid.');
    }
    if (!Array.isArray(product.colors) || !product.colors.includes(requested.color) ||
        !Array.isArray(product.sizes) || !product.sizes.includes(requested.size)) {
      throw validationError(`The selected colour or size is unavailable for ${product.name}.`);
    }
    const variantId = `${product.id}|${requested.color}|${requested.size}`;
    quantitiesByVariant.set(variantId, (quantitiesByVariant.get(variantId) || 0) + quantity);
    if (quantitiesByVariant.get(variantId) > MAX_QUANTITY) {
      throw validationError('The selected quantity exceeds the limit.');
    }
  }

  const items = [...quantitiesByVariant.entries()].map(([variantId, quantity]) => {
    const [id, color, size] = variantId.split('|');
    const product = byId.get(id);
    const unitPence = asPence(product.price);
    if (typeof product.name !== 'string' || !product.name.trim()) {
      throw new Error('The trusted product catalogue contains an invalid product name.');
    }
    return {
      id,
      name: product.name.trim().slice(0, 127),
      color,
      size,
      quantity,
      unitPence,
      linePence: unitPence * quantity
    };
  });
  const subtotalPence = items.reduce((sum, item) => sum + item.linePence, 0);
  const shippingPence = subtotalPence >= FREE_DELIVERY_THRESHOLD_PENCE ? 0 : UK_DELIVERY_PENCE;
  return {
    customer,
    items,
    subtotalPence,
    shippingPence,
    totalPence: subtotalPence + shippingPence
  };
}

function amount(value) {
  return (value / 100).toFixed(2);
}

function allowedOrigins(env) {
  return new Set(String(env.ALLOWED_ORIGINS || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean));
}

function corsHeaders(request, env) {
  const origin = request.headers.get('Origin');
  const headers = { 'Vary': 'Origin' };
  if (origin && allowedOrigins(env).has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin;
    headers['Access-Control-Allow-Methods'] = 'GET, POST, OPTIONS';
    headers['Access-Control-Allow-Headers'] = 'Content-Type';
    headers['Access-Control-Max-Age'] = '600';
  }
  return headers;
}

function requireOrigin(request, env) {
  const origin = request.headers.get('Origin');
  if (!origin || !allowedOrigins(env).has(origin)) {
    throw Object.assign(new Error('This website is not allowed to use checkout.'), { status: 403 });
  }
}

function paypalApi(env) {
  if (env.PAYPAL_ENV !== 'sandbox') {
    throw Object.assign(new Error('PayPal checkout is sandbox-only.'), { status: 503 });
  }
  return 'https://api-m.sandbox.paypal.com';
}

async function paypalAccessToken(env) {
  if (!env.PAYPAL_CLIENT_ID || !env.PAYPAL_CLIENT_SECRET) {
    throw Object.assign(new Error('PayPal Sandbox credentials are not configured.'), { status: 503 });
  }
  const response = await fetch(`${paypalApi(env)}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${btoa(`${env.PAYPAL_CLIENT_ID}:${env.PAYPAL_CLIENT_SECRET}`)}`,
      'content-type': 'application/x-www-form-urlencoded'
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('PayPal Sandbox authentication failed.');
  const data = await response.json();
  if (typeof data.access_token !== 'string') throw new Error('PayPal returned an invalid access token.');
  return data.access_token;
}

async function paypalRequest(env, token, path, options = {}) {
  const headers = {
    authorization: `Bearer ${token}`,
    'content-type': 'application/json',
    ...(options.requestId ? { 'PayPal-Request-Id': options.requestId } : {})
  };
  const response = await fetch(`${paypalApi(env)}${path}`, {
    method: options.method || 'GET',
    headers,
    ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    signal: AbortSignal.timeout(15_000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error('PayPal could not complete the request.');
    error.status = response.status >= 500 ? 502 : 400;
    throw error;
  }
  return data;
}

async function loadProducts(env) {
  const catalogUrl = new URL(env.CATALOG_URL || 'https://wardacollection.com/products.json');
  if (catalogUrl.protocol !== 'https:' || catalogUrl.hostname !== 'wardacollection.com' ||
      catalogUrl.pathname !== '/products.json') {
    throw new Error('The trusted product catalogue URL is invalid.');
  }
  const response = await fetch(catalogUrl, {
    headers: { accept: 'application/json' },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000)
  });
  if (!response.ok) throw new Error('The product catalogue is temporarily unavailable.');
  const products = await response.json();
  if (!Array.isArray(products)) throw new Error('The trusted product catalogue is invalid.');
  return products;
}

async function fingerprint(value) {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
}

async function readJsonBody(request) {
  const length = Number(request.headers.get('Content-Length') || 0);
  if (length > MAX_BODY_BYTES) throw Object.assign(new Error('Checkout request is too large.'), { status: 413 });
  const reader = request.body?.getReader();
  if (!reader) throw Object.assign(new Error('Checkout request is empty.'), { status: 400 });
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BODY_BYTES) {
      await reader.cancel();
      throw Object.assign(new Error('Checkout request is too large.'), { status: 413 });
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  try {
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw Object.assign(new Error('Checkout request is invalid.'), { status: 400 });
  }
}

async function createOrder(request, env) {
  requireOrigin(request, env);
  if (!env.DB) throw Object.assign(new Error('Order storage is not configured.'), { status: 503 });
  const body = await readJsonBody(request);
  const requestId = String(body?.requestId || '');
  if (!UUID_PATTERN.test(requestId)) throw validationError('Checkout request ID is invalid.');

  const products = await loadProducts(env);
  const order = calculateOrder(body, products);
  if (!Number.isSafeInteger(body.expectedTotalPence) || body.expectedTotalPence !== order.totalPence) {
    throw Object.assign(new Error('The order total has changed. Refresh checkout and review the current prices before continuing.'), { status: 409 });
  }
  const requestFingerprint = await fingerprint({
    customer: order.customer,
    items: order.items,
    totalPence: order.totalPence
  });
  const existing = await env.DB.prepare(
    'SELECT * FROM paypal_orders WHERE request_id = ?'
  ).bind(requestId).first();
  if (existing && existing.request_fingerprint !== requestFingerprint) {
    throw Object.assign(new Error('This checkout attempt has already been used with different details. Contact support before starting another payment.'), { status: 409 });
  }
  if (existing?.status === 'paid') {
    throw Object.assign(new Error('This order has already been paid.'), { status: 409 });
  }
  if (existing?.paypal_order_id && existing.status === 'created') {
    return { id: existing.paypal_order_id, status: 'CREATED', sandbox: true };
  }
  if (existing) requireRecentReservation(existing);
  if (!existing) {
    await env.DB.prepare(
      `INSERT OR IGNORE INTO paypal_orders
        (order_key, request_id, request_fingerprint, status, amount_gbp_pence,
         shipping_gbp_pence, customer_name, customer_email, shipping_json, items_json)
       VALUES (?, ?, ?, 'creating', ?, ?, ?, ?, ?, ?)`
    ).bind(
      crypto.randomUUID(),
      requestId,
      requestFingerprint,
      order.totalPence,
      order.shippingPence,
      order.customer.name,
      order.customer.email,
      JSON.stringify(order.customer),
      JSON.stringify(order.items)
    ).run();
    const reserved = await env.DB.prepare(
      'SELECT request_fingerprint, status, paypal_order_id, created_at FROM paypal_orders WHERE request_id = ?'
    ).bind(requestId).first();
    if (!reserved || reserved.request_fingerprint !== requestFingerprint) {
      throw Object.assign(new Error('This checkout attempt has already been used with different details. Contact support before starting another payment.'), { status: 409 });
    }
    if (reserved.status === 'paid') {
      throw Object.assign(new Error('This order has already been paid.'), { status: 409 });
    }
    if (reserved.paypal_order_id && reserved.status === 'created') {
      return { id: reserved.paypal_order_id, status: 'CREATED', sandbox: true };
    }
    requireRecentReservation(reserved);
  }

  const token = await paypalAccessToken(env);
  const paypalOrder = await paypalRequest(env, token, '/v2/checkout/orders', {
    method: 'POST',
    requestId,
    body: {
      intent: 'CAPTURE',
      purchase_units: [{
        reference_id: requestId,
        custom_id: requestId,
        invoice_id: requestId,
        description: 'Warda Collection order',
        amount: {
          currency_code: 'GBP',
          value: amount(order.totalPence),
          breakdown: {
            item_total: { currency_code: 'GBP', value: amount(order.subtotalPence) },
            shipping: { currency_code: 'GBP', value: amount(order.shippingPence) }
          }
        },
        items: order.items.map(item => ({
          name: item.name.slice(0, 127),
          description: `Colour: ${item.color}; Size: ${item.size}`,
          sku: item.id.slice(0, 127),
          quantity: String(item.quantity),
          unit_amount: { currency_code: 'GBP', value: amount(item.unitPence) },
          category: 'PHYSICAL_GOODS'
        })),
        shipping: {
          name: { full_name: order.customer.name },
          address: {
            address_line_1: order.customer.address,
            admin_area_2: order.customer.city,
            postal_code: order.customer.postcode,
            country_code: 'GB'
          }
        }
      }],
      application_context: {
        brand_name: 'Warda Collection',
        user_action: 'PAY_NOW',
        shipping_preference: 'SET_PROVIDED_ADDRESS'
      }
    }
  });
  if (typeof paypalOrder.id !== 'string' || paypalOrder.status !== 'CREATED') {
    throw new Error('PayPal returned an invalid order.');
  }
  await env.DB.prepare(
    `UPDATE paypal_orders SET paypal_order_id = ?, status = 'created'
     WHERE request_id = ? AND request_fingerprint = ? AND status = 'creating'`
  ).bind(paypalOrder.id, requestId, requestFingerprint).run();
  const saved = await env.DB.prepare(
    'SELECT * FROM paypal_orders WHERE request_id = ?'
  ).bind(requestId).first();
  if (!saved || saved.paypal_order_id !== paypalOrder.id || saved.status !== 'created') {
    throw Object.assign(new Error('This checkout attempt could not be safely resumed. Contact support before starting another payment.'), { status: 409 });
  }
  return { id: paypalOrder.id, status: paypalOrder.status, sandbox: true };
}

function verifyPaypalOrder(order, record) {
  if (!order || order.id !== record.paypal_order_id ||
      order.purchase_units?.length !== 1 ||
      order.purchase_units[0].custom_id !== record.request_id) {
    throw Object.assign(new Error('The PayPal order could not be verified.'), { status: 400 });
  }
  const purchaseUnit = order.purchase_units[0];
  const total = purchaseUnit.amount;
  if (total?.currency_code !== 'GBP' || total.value !== amount(record.amount_gbp_pence)) {
    throw Object.assign(new Error('PayPal returned an unexpected order total.'), { status: 400 });
  }
  return purchaseUnit;
}

async function captureOrder(request, env, orderId) {
  requireOrigin(request, env);
  if (!env.DB) throw Object.assign(new Error('Order storage is not configured.'), { status: 503 });
  if (!/^[A-Z0-9]{10,32}$/i.test(orderId)) throw validationError('PayPal order ID is invalid.');
  const record = await env.DB.prepare(
    'SELECT * FROM paypal_orders WHERE paypal_order_id = ?'
  ).bind(orderId).first();
  if (!record || record.status === 'creating') {
    throw Object.assign(new Error('This PayPal order was not found.'), { status: 404 });
  }

  const token = await paypalAccessToken(env);
  let paypalOrder = await paypalRequest(env, token, `/v2/checkout/orders/${encodeURIComponent(orderId)}`);
  let purchaseUnit = verifyPaypalOrder(paypalOrder, record);
  if (paypalOrder.status === 'APPROVED') {
    await paypalRequest(env, token, `/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`, {
      method: 'POST',
      requestId: `capture-${orderId}`.slice(0, 38),
      body: {}
    });
    paypalOrder = await paypalRequest(env, token, `/v2/checkout/orders/${encodeURIComponent(orderId)}`);
    purchaseUnit = verifyPaypalOrder(paypalOrder, record);
  }
  if (paypalOrder.status !== 'COMPLETED') {
    throw Object.assign(new Error('PayPal has not confirmed payment. No order was marked paid.'), { status: 402 });
  }
  const capture = purchaseUnit.payments?.captures?.find(entry => entry.status === 'COMPLETED');
  if (!capture || capture.amount?.currency_code !== 'GBP' ||
      capture.amount.value !== amount(record.amount_gbp_pence)) {
    throw Object.assign(new Error('PayPal payment confirmation did not match the order total.'), { status: 402 });
  }

  await env.DB.prepare(
    `UPDATE paypal_orders SET status = 'paid', capture_id = ?, paid_at = CURRENT_TIMESTAMP
     WHERE paypal_order_id = ? AND status != 'paid'`
  ).bind(capture.id, orderId).run();
  const saved = await env.DB.prepare(
    'SELECT status, capture_id, amount_gbp_pence FROM paypal_orders WHERE paypal_order_id = ?'
  ).bind(orderId).first();
  if (saved?.status !== 'paid' || saved.capture_id !== capture.id) {
    throw new Error('Payment was confirmed but the order record could not be verified. Contact customer support before retrying.');
  }
  return {
    paid: true,
    sandbox: true,
    orderRef: orderId,
    captureRef: capture.id,
    amountTotalGbp: Number((saved.amount_gbp_pence / 100).toFixed(2))
  };
}

export default {
  async fetch(request, env) {
    const headers = corsHeaders(request, env);
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') {
      if (!headers['Access-Control-Allow-Origin']) return new Response(null, { status: 403 });
      return new Response(null, { status: 204, headers });
    }
    if (request.method === 'GET' && url.pathname === '/api/paypal/config') {
      if (!headers['Access-Control-Allow-Origin']) return json({ error: 'Origin not allowed.' }, 403);
      if (env.PAYPAL_ENV !== 'sandbox' || !env.PAYPAL_CLIENT_ID) {
        return json({ error: 'PayPal Sandbox is not configured.' }, 503, headers);
      }
      return json({ clientId: env.PAYPAL_CLIENT_ID, currency: 'GBP', sandbox: true }, 200, headers);
    }
    try {
      if (request.method === 'POST' && url.pathname === '/api/paypal/orders') {
        return json(await createOrder(request, env), 200, headers);
      }
      const captureMatch = url.pathname.match(/^\/api\/paypal\/orders\/([^/]+)\/capture$/);
      if (request.method === 'POST' && captureMatch) {
        return json(await captureOrder(request, env, decodeURIComponent(captureMatch[1])), 200, headers);
      }
      return json({ error: 'Not found.' }, 404, headers);
    } catch (error) {
      const status = error.status || 502;
      if (!error.status) console.error('PayPal checkout request failed.', error);
      return json({
        error: error.status ? error.message : 'PayPal checkout is temporarily unavailable.'
      }, status, headers);
    }
  }
};
