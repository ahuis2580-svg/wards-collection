/* Warda Collection storefront commerce: currency, product modal, persistent bag and PayPal checkout. */
(() => {
  'use strict';
  const BAG_KEY = 'wardsBag';
  const CURRENCY_KEY = 'wardsCurrency';
  const MAX_QTY = 99;
  const currencies = {
    GBP: { label: 'GBP £', symbol: '£', rate: 1 },
    USD: { label: 'USD $', symbol: '$', rate: 1.27 },
    EUR: { label: 'EUR €', symbol: '€', rate: 1.17 },
    AED: { label: 'AED د.إ', symbol: 'د.إ ', rate: 4.67 },
    SAR: { label: 'SAR ﷼', symbol: '﷼ ', rate: 4.76 },
    CAD: { label: 'CAD C$', symbol: 'C$', rate: 1.74 },
    AUD: { label: 'AUD A$', symbol: 'A$', rate: 1.96 }
  };
  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char]));
  const safeStorage = (method, key, value) => { try { return value === undefined ? localStorage[method](key) : localStorage[method](key, value); } catch { return null; } };
  let currency = currencies[safeStorage('getItem', CURRENCY_KEY)] ? safeStorage('getItem', CURRENCY_KEY) : 'GBP';
  let products = [];
  let activeProduct = null;
  let selectedColor = '';
  let selectedSize = '';
  let modalQty = 1;
  const getBag = () => { try { const data = JSON.parse(safeStorage('getItem', BAG_KEY) || '[]'); return Array.isArray(data) ? data : []; } catch { return []; } };
  const saveBag = bag => { safeStorage('setItem', BAG_KEY, JSON.stringify(bag)); renderBag(); updateCount(); window.dispatchEvent(new CustomEvent('wards:bagchange')); };
  const getPrice = product => {
    const explicit = Number(product?.price);
    if (Number.isFinite(explicit) && explicit >= 0) return explicit;
    // Temporary catalogue defaults (GBP) until a product has an explicit `price` in products.json.
    if (product?.cat === 'Wide Tops') return 38;
    if (product?.cat === 'Dresses') return 68;
    if (product?.cat === 'Abayas') return 74;
    if (product?.cat === 'Outerwear') return 88;
    if (product?.cat === 'Co-Ords') return 72;
    return 48;
  };
  const money = amount => `${currencies[currency].symbol}${(Number(amount || 0) * currencies[currency].rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const gbp = amount => `£${Number(amount || 0).toFixed(2)}`;
  const shipping = subtotal => subtotal >= 75 || subtotal === 0 ? 0 : 4.95;
  const itemCount = bag => bag.reduce((sum, item) => sum + Math.max(0, Math.min(MAX_QTY, Number(item.qty) || 0)), 0);
  function updateCount() { document.querySelectorAll('.bag-count,#bagCount,[data-bag-count]').forEach(node => { node.textContent = String(itemCount(getBag())); }); }
  function ensureCurrencySelect() {
    const header = document.querySelector('.site-header');
    if (!header || header.querySelector('[data-currency-select]')) return;
    const select = document.createElement('label');
    select.className = 'currency-control';
    select.innerHTML = `<span>Currency</span><select data-currency-select aria-label="Choose currency">${Object.entries(currencies).map(([code, value]) => `<option value="${code}">${escape(value.label)}</option>`).join('')}</select>`;
    select.querySelector('select').value = currency;
    const bagButton = header.querySelector('[data-bag-open]');
    if (bagButton) header.insertBefore(select, bagButton); else header.append(select);
    const mobileNav = document.querySelector('[data-mobile-nav]');
    if (mobileNav && !mobileNav.querySelector('[data-currency-select]')) {
      const clone = select.cloneNode(true); clone.querySelector('select').value = currency; mobileNav.append(clone);
    }
  }
  function setCurrency(code) {
    if (!currencies[code] || currency === code) return;
    currency = code; safeStorage('setItem', CURRENCY_KEY, code);
    document.querySelectorAll('[data-currency-select]').forEach(select => { select.value = code; });
    refreshPrices(); renderBag(); updateCount();
    if (document.getElementById('checkoutForm')) renderCheckout();
  }
  function refreshPrices() {
    document.querySelectorAll('[data-price-product]').forEach(node => {
      const product = products.find(entry => String(entry.id) === node.dataset.priceProduct);
      if (product) node.textContent = money(getPrice(product));
    });
    document.querySelectorAll('[data-card-price]').forEach(node => {
      const product = products.find(entry => String(entry.id) === node.dataset.cardPrice);
      if (product) node.textContent = money(getPrice(product));
    });
    if (activeProduct) renderModal();
  }
  function ensureDrawer() {
    let root = document.getElementById('bagRoot');
    if (!root) { root = document.createElement('div'); root.id = 'bagRoot'; document.body.append(root); }
    if (!root.querySelector('.bag-drawer')) root.innerHTML = `<div class="drawer-backdrop" data-bag-backdrop></div><aside class="bag-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag" aria-hidden="true"><div class="baghead"><h2>Your Bag <span data-drawer-count></span></h2><button class="bag-close" type="button" data-bag-close aria-label="Close bag">×</button></div><div class="bag-items" id="bagItems"></div><div class="bagfoot"><p class="bag-price-note">Complimentary UK delivery on orders over ${money(75)}.</p><div class="bag-totals"><p><span>Subtotal</span><strong data-bag-subtotal></strong></p><p><span>Shipping</span><strong data-bag-shipping></strong></p><p><span>Total</span><strong data-bag-total></strong></p></div><a class="store-button" data-checkout-link href="/checkout.html">Proceed to Checkout</a></div></aside>`;
    return root;
  }
  function renderBag() {
    const root = ensureDrawer();
    const bag = getBag();
    const list = root.querySelector('#bagItems');
    if (!list) return;
    root.querySelector('[data-drawer-count]').textContent = itemCount(bag) ? `(${itemCount(bag)})` : '';
    if (!bag.length) list.innerHTML = '<p class="bag-empty">Your bag is empty. Explore the collection to find your next favourite.</p>';
    else list.innerHTML = bag.map((item, index) => {
      const key = item.variantId || `${item.id}|${item.color || ''}|${item.size || ''}`;
      const price = Number.isFinite(Number(item.price)) ? Number(item.price) : getPrice(item);
      return `<article class="bag-item" data-bag-key="${escape(key)}"><img 
     src="${escape(String(item.img || '').startsWith('https://cf.cjdropshipping.com/') ? item.img : '/' + (item.img || ''))}" alt="${escape(item.name || 'Product')}" loading="lazy"><div class="bag-item-copy"><h3>${escape(item.name)}</h3><p>${escape(item.color || '')} · Size ${escape(item.size || '')}</p><p class="bag-line-price">${money(price * (Number(item.qty) || 1))}</p><div class="qty-controls"><button type="button" data-qty="-1" data-key="${escape(key)}" aria-label="Decrease quantity">−</button><span>${Number(item.qty) || 1}</span><button type="button" data-qty="1" data-key="${escape(key)}" aria-label="Increase quantity">+</button></div><button type="button" class="remove-btn" data-remove-key="${escape(key)}">Remove</button></div></article>`;
    }).join('');
    const subtotal = bag.reduce((sum, item) => sum + (Number(item.price) || getPrice(item)) * (Number(item.qty) || 1), 0);
    root.querySelector('[data-bag-subtotal]').textContent = money(subtotal);
    root.querySelector('[data-bag-shipping]').textContent = shipping(subtotal) ? money(shipping(subtotal)) : 'Complimentary';
    root.querySelector('[data-bag-total]').textContent = money(subtotal + shipping(subtotal));
    root.querySelector('[data-checkout-link]').setAttribute('aria-disabled', String(!bag.length));
    updateCount();
  }
  function openBag() { const root = ensureDrawer(); renderBag(); root.querySelector('.bag-drawer').classList.add('open'); root.querySelector('.bag-drawer').setAttribute('aria-hidden', 'false'); root.querySelector('.drawer-backdrop').classList.add('open'); document.body.classList.add('bag-open'); root.querySelector('[data-bag-close]').focus(); }
  function closeBag() { const root = document.getElementById('bagRoot'); root?.querySelector('.bag-drawer')?.classList.remove('open'); root?.querySelector('.bag-drawer')?.setAttribute('aria-hidden', 'true'); root?.querySelector('.drawer-backdrop')?.classList.remove('open'); document.body.classList.remove('bag-open'); }
  function ensureModal() {
    if (document.getElementById('productModal')) return;
    const node = document.createElement('div'); node.id = 'productModal'; node.className = 'product-modal-wrap'; node.hidden = true;
    node.innerHTML = `<button class="product-modal-backdrop" type="button" data-modal-close aria-label="Close product details"></button><section class="product-modal" role="dialog" aria-modal="true" aria-labelledby="modalName"><button class="modal-close" type="button" data-modal-close aria-label="Close">×</button><div class="modal-image"><img data-modal-image alt=""></div><div class="modal-copy"><p class="eyebrow" data-modal-category></p><h2 id="modalName"></h2><p class="modal-price" data-modal-price></p><p data-modal-description></p><fieldset><legend>Colour <span data-selected-color></span></legend><div class="swatches" data-modal-colors></div></fieldset><fieldset><legend>Size <span data-selected-size></span></legend><div class="size-pills" data-modal-sizes></div></fieldset><div class="modal-quantity"><span>Quantity</span><button type="button" data-modal-qty="-1" aria-label="Decrease quantity">−</button><output data-modal-quantity>1</output><button type="button" data-modal-qty="1" aria-label="Increase quantity">+</button></div><p class="store-status" data-modal-status role="status" aria-live="polite"></p><button class="store-button" type="button" data-modal-add>Add to Bag</button></div></section>`;
    document.body.append(node);
  }
  function renderModal() {
    const modal = document.getElementById('productModal');
if (!modal || !activeProduct) return;
const modalImage = activeProduct.id === 'SS-10' ? (activeProduct.colorImages?.[selectedColor] || activeProduct.img) : activeProduct.img;
modal.querySelector('[data-modal-image]').src = String(modalImage || '').startsWith('https://cf.cjdropshipping.com/') ? modalImage : '/' + modalImage;
modal.querySelector('[data-modal-image]').alt = activeProduct.name;
    modal.querySelector('[data-modal-category]').textContent = activeProduct.cat || 'Warda Collection';
    modal.querySelector('#modalName').textContent = activeProduct.name;
    modal.querySelector('[data-modal-price]').textContent = money(getPrice(activeProduct));
    modal.querySelector('[data-modal-description]').textContent = activeProduct.desc || '';
    modal.querySelector('[data-modal-colors]').innerHTML = (activeProduct.colors || []).map((color, i) => `<button type="button" class="swatch ${color === selectedColor ? 'selected' : ''}" data-color-choice="${escape(color)}" aria-label="${escape(color)}" aria-pressed="${color === selectedColor}" title="${escape(color)}" style="--swatch:${swatchColor(color)}">${i === 0 ? '<span class="visually-hidden">' + escape(color) + '</span>' : ''}</button>`).join('');
    modal.querySelector('[data-selected-color]').textContent = selectedColor ? `· ${selectedColor}` : '· Choose a colour';
    modal.querySelector('[data-modal-sizes]').innerHTML = (activeProduct.sizes || []).map(size => `<button type="button" class="size-pill ${size === selectedSize ? 'selected' : ''}" data-size-choice="${escape(size)}" aria-pressed="${size === selectedSize}">${escape(size)}</button>`).join('');
    modal.querySelector('[data-selected-size]').textContent = selectedSize ? `· ${selectedSize}` : '· Choose a size';
    modal.querySelector('[data-modal-quantity]').textContent = String(modalQty);
  }
  function swatchColor(name) { const colors = { black:'#222', charcoal:'#555', navy:'#27364b', blue:'#6d8da9', rose:'#bd777d', blush:'#d7a4a4', sage:'#8d987d', olive:'#747b4e', ivory:'#f2eee5', stone:'#b8afa0', taupe:'#9b8876', mocha:'#805f4c', chocolate:'#51372f', plum:'#70435f', lavender:'#b5a2c6', lilac:'#c7b2d8', mustard:'#c09a38', teal:'#4d8580', aqua:'#7bb9b8', grey:'#9c9c9c', oatmeal:'#c9b99a', sand:'#d4c3a0', mauve:'#ad8498' }; return colors[String(name).toLowerCase()] || '#a59b8c'; }
  function showProduct(product) { activeProduct = product; selectedColor = ''; selectedSize = ''; modalQty = 1; ensureModal(); renderModal(); const modal = document.getElementById('productModal'); modal.hidden = false; document.body.classList.add('modal-open'); modal.querySelector('.modal-close').focus(); }
  function addVariant(product, color, size, qty = 1) {
    if (!product || !(product.colors || []).includes(color) || !(product.sizes || []).includes(size)) return false;
    const bag = getBag(); const variantId = `${product.id}|${color}|${size}`; const found = bag.find(item => (item.variantId || `${item.id}|${item.color}|${item.size}`) === variantId);
    if (found) found.qty = Math.min(MAX_QTY, (Number(found.qty) || 1) + qty);
    else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.img, price: getPrice(product), qty: Math.min(MAX_QTY, qty) });
    saveBag(bag); return true;
  }
  function subtotal() { return getBag().reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.qty) || 1), 0); }
  function renderCheckout() {
    const summary = document.getElementById('checkoutItems'); if (!summary) return;
    const bag = getBag();
    summary.innerHTML = bag.length ? bag.map(item => `<div class="checkout-line"><span>${escape(item.name)}<small>${escape(item.color)} · ${escape(item.size)} × ${Number(item.qty) || 1}</small></span><strong>${money((Number(item.price) || 0) * (Number(item.qty) || 1))}</strong></div>`).join('') : '<p>Your bag is empty. <a href="/shop.html">Continue shopping</a>.</p>';
    const sub = subtotal();
    document.querySelectorAll('[data-checkout-subtotal]').forEach(node => node.textContent = money(sub));
    document.querySelectorAll('[data-checkout-shipping]').forEach(node => node.textContent = shipping(sub) ? money(shipping(sub)) : 'Complimentary');
    document.querySelectorAll('[data-checkout-total]').forEach(node => node.textContent = money(sub + shipping(sub)));
    const pay = document.getElementById('paypalButtons'); if (pay) { pay.innerHTML = ''; if (bag.length && document.getElementById('checkoutForm')?.reportValidity() === false) return; if (bag.length) loadPayPal(); }
  }
  function paypalClientId() { return window.PAYPAL_CLIENT_ID || document.querySelector('meta[name="paypal-client-id"]')?.content || 'sb'; }
  function loadPayPal() {
    const container = document.getElementById('paypalButtons'); if (!container) return;
    const id = paypalClientId();
    if (window.paypal && window.paypal.__wardsCurrency === currency) { renderPayPalButtons(); return; }
    const old = document.getElementById('paypal-sdk'); if (old) old.remove();
    window.paypal = undefined;
    const script = document.createElement('script'); script.id = 'paypal-sdk';
    script.src = `https://www.paypal.com/sdk/js?client-id=${encodeURIComponent(id)}&currency=${currency}&enable-funding=card,paylater&components=buttons`;
    script.onload = () => { if (window.paypal) { window.paypal.__wardsCurrency = currency; renderPayPalButtons(); } };
    script.onerror = () => { const error = document.getElementById('paymentError'); if (error) error.textContent = 'PayPal could not be loaded. Please try again later.'; };
    document.head.append(script);
  }
  function renderPayPalButtons() {
    const target = document.getElementById('paypalButtons'); if (!target || !window.paypal) return;
    target.innerHTML = '';
    window.paypal.Buttons({
      style: { layout: 'vertical', shape: 'rect', label: 'paypal' },
      onClick: (_data, actions) => document.getElementById('checkoutForm').reportValidity() ? actions.resolve() : actions.reject(),
      createOrder: (_data, actions) => {
        const form = document.getElementById('checkoutForm'); if (!form.reportValidity()) return Promise.reject(new Error('Complete the shipping details first.'));
        const data = new FormData(form); const bag = getBag(); const sub = subtotal(); const ship = shipping(sub);
        const items = bag.map(item => ({ name: String(item.name).slice(0, 127), description: `Colour: ${item.color}; Size: ${item.size}; Product: ${item.id}`, unit_amount: { currency_code: currency, value: (Number(item.price) * currencies[currency].rate).toFixed(2) }, quantity: String(item.qty), category: 'PHYSICAL_GOODS', sku: String(item.id) }));
        const value = Number(((sub + ship) * currencies[currency].rate).toFixed(2));
        return actions.order.create({ intent: 'CAPTURE', purchase_units: [{ description: `Warda Collection order for ${data.get('name')}`, amount: { currency_code: currency, value: value.toFixed(2), breakdown: { item_total: { currency_code: currency, value: (sub * currencies[currency].rate).toFixed(2) }, shipping: { currency_code: currency, value: (ship * currencies[currency].rate).toFixed(2) } } }, items, shipping: { name: { full_name: data.get('name') }, address: { address_line_1: data.get('address'), postal_code: data.get('postcode'), admin_area_2: data.get('city') || '', country_code: data.get('country') } } }] });
      },
      onApprove: (_data, actions) => actions.order.capture().then(details => {
        const form = document.getElementById('checkoutForm'); const buyer = new FormData(form); const id = details.id || details.purchase_units?.[0]?.payments?.captures?.[0]?.id || 'received';
        document.getElementById('checkoutPanel').hidden = true;
        const confirmation = document.getElementById('orderConfirmation'); confirmation.hidden = false;
        confirmation.querySelector('[data-confirmation-name]').textContent = buyer.get('name'); confirmation.querySelector('[data-confirmation-id]').textContent = id;
        safeStorage('removeItem', BAG_KEY); updateCount();
      }),
      onError: error => { const node = document.getElementById('paymentError'); if (node) node.textContent = error?.message || 'Payment could not be completed. Please try again.'; }
    }).render(target);
  }
  function initializeCheckout() {
    const form = document.getElementById('checkoutForm'); if (!form) return;
    form.addEventListener('input', () => { const err = document.getElementById('paymentError'); if (err) err.textContent = ''; });
    form.addEventListener('change', () => renderCheckout());
    document.getElementById('checkoutCurrency')?.addEventListener('change', event => setCurrency(event.target.value));
    renderCheckout();
  }
  async function loadProducts() {
    try { const response = await fetch('/products.json', { cache: 'no-store' }); if (response.ok) { const data = await response.json(); if (Array.isArray(data)) products = data.filter(item => item && item.id && item.name && item.img); } } catch { /* Existing product page content remains usable offline. */ }
  }
  function enhancePrices() {
    document.querySelectorAll('.store-card,.product-card').forEach(card => {
      const title = card.querySelector('h3')?.textContent?.trim(); const product = products.find(entry => entry.name === title || card.textContent.includes(entry.name));
      if (!product) return;
      let price = card.querySelector('[data-card-price]') || card.querySelector('.store-card-price,.product-price');
      if (!price) { price = document.createElement('p'); price.className = 'store-card-price'; const copy = card.querySelector('.store-card-copy,.product-info'); copy?.insertBefore(price, copy.querySelector('p:nth-of-type(2)')); }
      if (price) { price.dataset.cardPrice = product.id; price.textContent = money(getPrice(product)); }
    });
  }
  function begin() {
    ensureCurrencySelect(); ensureDrawer(); ensureModal(); updateCount(); renderBag(); initializeCheckout(); enhancePrices();
    document.querySelectorAll('[data-currency-select]').forEach(select => { select.value = currency; });
    document.querySelectorAll('[data-currency-select]').forEach(select => select.addEventListener('change', event => setCurrency(event.target.value)));
    if (document.getElementById('checkoutCurrency')) document.getElementById('checkoutCurrency').value = currency;
    try { if (sessionStorage.getItem('openWardsBag') === 'yes') { sessionStorage.removeItem('openWardsBag'); openBag(); } } catch { /* optional */ }
  }
  document.addEventListener('click', event => {
    const currencySelect = event.target.closest('[data-currency-select]');
    const card = event.target.closest('.store-card,.product-card');
    const addButton = event.target.closest('[data-modal-add]');
    if (addButton) { event.preventDefault(); const status = document.querySelector('[data-modal-status]'); if (!selectedColor || !selectedSize) { status.textContent = 'Choose a colour and size before adding this style.'; return; } if (!addVariant(activeProduct, selectedColor, selectedSize, modalQty)) { status.textContent = 'Please choose an available colour and size.'; return; } document.getElementById('productModal').hidden = true; document.body.classList.remove('modal-open'); openBag(); return; }
    const colorChoice = event.target.closest('[data-color-choice]'); if (colorChoice) { selectedColor = colorChoice.dataset.colorChoice; renderModal(); return; }
    const sizeChoice = event.target.closest('[data-size-choice]'); if (sizeChoice) { selectedSize = sizeChoice.dataset.sizeChoice; renderModal(); return; }
    const qty = event.target.closest('[data-modal-qty]'); if (qty) { modalQty = Math.max(1, Math.min(MAX_QTY, modalQty + Number(qty.dataset.modalQty))); renderModal(); return; }
    if (event.target.closest('[data-modal-close]')) { const modal = document.getElementById('productModal'); if (modal) modal.hidden = true; document.body.classList.remove('modal-open'); return; }
    const adjust = event.target.closest('[data-qty]'); if (adjust) { const bag = getBag(); const item = bag.find(entry => (entry.variantId || `${entry.id}|${entry.color}|${entry.size}`) === adjust.dataset.key); if (item) { item.qty = Math.max(1, Math.min(MAX_QTY, (Number(item.qty) || 1) + Number(adjust.dataset.qty))); saveBag(bag); } return; }
    const remove = event.target.closest('[data-remove-key]'); if (remove) { saveBag(getBag().filter(item => (item.variantId || `${item.id}|${item.color}|${item.size}`) !== remove.dataset.removeKey)); return; }
    if (event.target.closest('[data-bag-close]') || event.target.matches('[data-bag-backdrop]')) { closeBag(); return; }
    if (event.target.closest('[data-bag-open]')) { event.preventDefault(); openBag(); return; }
    if (card && !event.target.closest('button,select,input,[data-store-add],[data-add]')) {
      const product = products.find(item => card.textContent.includes(item.name));
      if (product) { event.preventDefault(); showProduct(product); }
      return;
    }
    const checkoutLink = event.target.closest('[data-checkout-link]'); if (checkoutLink && !getBag().length) { event.preventDefault(); return; }
  }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') { closeBag(); const modal = document.getElementById('productModal'); if (modal && !modal.hidden) { modal.hidden = true; document.body.classList.remove('modal-open'); } } });
  window.addEventListener('storage', event => { if (event.key === BAG_KEY) renderBag(); if (event.key === CURRENCY_KEY && currencies[event.newValue]) setCurrency(event.newValue); });
  document.addEventListener('DOMContentLoaded', async () => { await loadProducts(); begin(); const observer = new MutationObserver(() => { ensureCurrencySelect(); enhancePrices(); }); if (document.body) observer.observe(document.body, { childList: true, subtree: true }); });
  window.WardaCommerce = { formatPrice: money, getCurrency: () => currency, setCurrency, getBag, addVariant, openBag };
})();
