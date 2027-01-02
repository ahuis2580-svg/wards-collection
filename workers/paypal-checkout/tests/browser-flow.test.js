import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const html = readFileSync(new URL('../../../checkout.html', import.meta.url), 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function storage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: key => data.has(key) ? data.get(key) : null,
    setItem: (key, value) => data.set(key, String(value)),
    removeItem: key => data.delete(key)
  };
}

test('a failed verification can be retried after refresh without creating a second order', async () => {
  const bag = JSON.stringify([{ id: 'TEST', name: 'Test item', color: 'Black', size: 'M', qty: 1 }]);
  const localStorage = storage({ wardsBag: bag });
  const sessionStorage = storage();
  let captures = 0;
  let creates = 0;
  let callbacks;
  const orderId = 'TESTORDER123456';

  async function loadPage() {
    const nodes = new Map();
    const node = id => {
      if (!nodes.has(id)) nodes.set(id, {
        textContent: '', hidden: false, disabled: false,
        replaceChildren() {}, appendChild() {}, reportValidity: () => true,
        scrollIntoView() {},
        addEventListener(event, callback) { this[event] = callback; }
      });
      return nodes.get(id);
    };
    const document = {
      baseURI: 'https://wardacollection.com/checkout.html',
      getElementById: node,
      querySelector: () => ({ content: 'https://worker.example' }),
      querySelectorAll: () => [],
      createElement: () => ({}),
      head: { appendChild: element => element.onload() },
      addEventListener(event, callback) { if (event === 'DOMContentLoaded') this.start = callback; }
    };
    const window = {
      paypal: {
        Buttons(options) {
          callbacks = options;
          return { render: async () => {} };
        }
      },
      dispatchEvent() {},
      WardaCommerce: { getBag: () => [], closeBag() {} }
    };
    const fetch = async input => {
      const url = String(input);
      if (url.endsWith('products.json')) return Response.json([
        { id: 'TEST', price: 75, colors: ['Black'], sizes: ['M'] }
      ]);
      if (url.endsWith('/config')) return Response.json({
        clientId: 'sandbox-id', currency: 'GBP', sandbox: true
      });
      if (url.endsWith('/orders')) {
        creates++;
        return Response.json({ id: orderId, sandbox: true });
      }
      if (url.endsWith('/capture')) {
        captures++;
        return captures === 1
          ? Response.json({ error: 'Temporary outage' }, { status: 502 })
          : Response.json({ paid: true, sandbox: true, orderRef: orderId, amountTotalGbp: 75 });
      }
      throw new Error(`Unexpected request: ${url}`);
    };
    runInNewContext(script, {
      document, window, localStorage, sessionStorage, fetch, URL, Intl,
      crypto: { randomUUID: () => '4ec0b670-fcd9-4cd0-8d7f-97b021c97d04' },
      FormData: class { *[Symbol.iterator]() {} },
      CustomEvent: class {}
    });
    await document.start();
    return { node };
  }

  let page = await loadPage();
  assert.equal(await callbacks.createOrder(), orderId);
  await callbacks.onApprove({ orderID: orderId });
  assert.equal(localStorage.getItem('wardsBag'), bag);
  assert.equal(sessionStorage.getItem('wardaPaypalPendingOrder'), orderId);
  assert.equal(page.node('retryPayment').hidden, false);

  callbacks = undefined;
  page = await loadPage();
  assert.equal(callbacks, undefined);
  assert.equal(page.node('retryPayment').hidden, false);
  await page.node('retryPayment').click();
  assert.equal(creates, 1);
  assert.equal(captures, 2);
  assert.equal(localStorage.getItem('wardsBag'), null);
  assert.equal(sessionStorage.getItem('wardaPaypalPendingOrder'), null);
  assert.equal(sessionStorage.getItem('wardaPaypalRequestId'), null);
  assert.equal(page.node('orderConfirmation').hidden, false);
});
