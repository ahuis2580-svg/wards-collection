/* Warda Collection storefront commerce: currency, product modal and persistent bag. */
(() => {
  'use strict';
  const BAG_KEY = 'wardsBag';
  const CURRENCY_KEY = 'wardsCurrency';
  const MAX_QTY = 99;
  const siteBase = new URL('.', document.currentScript.src);
  const assetUrl = path => /^https?:\/\//i.test(String(path))
    ? String(path)
    : new URL(String(path || '').replace(/^\/+/, ''), siteBase).href;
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
  const getBag = () => {
    try {
      const data = JSON.parse(safeStorage('getItem', BAG_KEY) || '[]');
      if (!Array.isArray(data)) return [];
      const byVariant = new Map();
      data.forEach(item => {
        if (!item || !item.id) return;
        const key = item.variantId || `${item.id}|${item.color || ''}|${item.size || ''}`;
        const qty = Math.max(1, Math.min(MAX_QTY, Number(item.qty) || 1));
        const existing = byVariant.get(key);
        if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + qty);
        else byVariant.set(key, { ...item, variantId: key, qty });
      });
      return [...byVariant.values()];
    } catch {
      return [];
    }
  };
  const saveBag = bag => {
    try {
      localStorage.setItem(BAG_KEY, JSON.stringify(bag));
    } catch {
      return false;
    }
    renderBag();
    updateCount();
    window.dispatchEvent(new CustomEvent('wards:bagchange'));
    return true;
  };
  const getPrice = product => {
    if (product?.price === null || product?.price === undefined || product.price === '') return null;
    const price = Number(product?.price);
    return Number.isFinite(price) && price >= 0 ? price : null;
  };
  const getProduct = id => products.find(product => String(product.id) === String(id));
  const getItemPrice = item => getPrice(getProduct(item.id));
  const money = amount => `${currencies[currency].symbol}${(Number(amount || 0) * currencies[currency].rate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const gbp = amount => `£${Number(amount || 0).toFixed(2)}`;
  const shipping = subtotal => subtotal >= 75 || subtotal === 0 ? 0 : 4.95;
  const itemCount = bag => bag.reduce((sum, item) => sum + Math.max(0, Math.min(MAX_QTY, Number(item.qty) || 0)), 0);
  function updateCount() { document.querySelectorAll('.bag-count,#bagCount,[data-bag-count]').forEach(node => { node.textContent = String(itemCount(getBag())); }); }
  function ensureCurrencySelect() {
    const header = document.querySelector('[data-site-header] .wc-header-inner')
      || document.querySelector('.site-header')
      || document.querySelector('[data-site-header]');
    if (!header || header.querySelector('[data-currency-select]')) return;
    const select = document.createElement('label');
    select.className = 'currency-control';
    select.innerHTML = `<span>Approx. currency</span><select data-currency-select aria-label="Choose approximate display currency">${Object.entries(currencies).map(([code, value]) => `<option value="${code}">${escape(value.label)}</option>`).join('')}</select>`;
    select.querySelector('select').value = currency;
    const headerActions = header.querySelector('.wc-header-right') || header;
    const bagButton = headerActions.querySelector('[data-bag-open]');
    if (bagButton) headerActions.insertBefore(select, bagButton); else headerActions.append(select);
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
  }
  function refreshPrices() {
    document.querySelectorAll('[data-price-product]').forEach(node => {
      const product = products.find(entry => String(entry.id) === node.dataset.priceProduct);
      if (product) node.textContent = getPrice(product) === null ? 'Price unavailable' : money(getPrice(product));
    });
    document.querySelectorAll('[data-card-price]').forEach(node => {
      const product = products.find(entry => String(entry.id) === node.dataset.cardPrice);
      if (product) node.textContent = getPrice(product) === null ? 'Price unavailable' : money(getPrice(product));
    });
    if (activeProduct) renderModal();
  }
  function ensureDrawer() {
    let root = document.getElementById('bagRoot');
    if (!root) { root = document.createElement('div'); root.id = 'bagRoot'; document.body.append(root); }
    if (!root.querySelector('[data-drawer-count]')) root.innerHTML = `<div class="drawer-backdrop" data-bag-backdrop></div><aside class="bag-drawer" role="dialog" aria-modal="true" aria-label="Shopping bag" aria-hidden="true"><div class="baghead"><h2>Your Bag <span data-drawer-count></span></h2><button class="bag-close" type="button" data-bag-close aria-label="Close bag">×</button></div><div class="bag-items" id="bagItems"></div><div class="bagfoot"><p class="bag-price-note">Complimentary UK delivery on orders of ${money(75)} or more. Other currencies are approximate; checkout is charged in GBP.</p><div class="bag-totals"><p><span>Subtotal</span><strong data-bag-subtotal></strong></p><p><span>Shipping</span><strong data-bag-shipping></strong></p><p><span>Total</span><strong data-bag-total></strong></p></div><a class="store-button" data-checkout-link href="${assetUrl('checkout.html')}">Proceed to Checkout</a></div></aside>`;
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
      const price = getItemPrice(item);
      const image = item.img || getProduct(item.id)?.img || '';
      return `<article class="bag-item" data-bag-key="${escape(key)}"><img src="${escape(assetUrl(image))}" alt="${escape(item.name || 'Product')}" loading="lazy"><div class="bag-item-copy"><h3>${escape(item.name)}</h3><p>${escape(item.color || '')} · Size ${escape(item.size || '')}</p><p class="bag-line-price">${price === null ? 'Price unavailable' : money(price * (Number(item.qty) || 1))}</p><div class="qty-controls"><button type="button" data-qty="-1" data-key="${escape(key)}" aria-label="Decrease quantity">−</button><span>${Number(item.qty) || 1}</span><button type="button" data-qty="1" data-key="${escape(key)}" aria-label="Increase quantity">+</button></div><button type="button" class="remove-btn" data-remove-key="${escape(key)}">Remove</button></div></article>`;
    }).join('');
    const subtotal = bag.reduce((sum, item) => {
      const price = getItemPrice(item);
      return price === null ? null : sum === null ? null : sum + price * (Number(item.qty) || 1);
    }, 0);
    root.querySelector('[data-bag-subtotal]').textContent = subtotal === null ? 'Price unavailable' : money(subtotal);
    root.querySelector('[data-bag-shipping]').textContent = subtotal === null ? 'Pending' : shipping(subtotal) ? money(shipping(subtotal)) : 'Complimentary';
    root.querySelector('[data-bag-total]').textContent = subtotal === null ? 'Price unavailable' : money(subtotal + shipping(subtotal));
    root.querySelector('[data-checkout-link]').setAttribute('aria-disabled', String(!bag.length || subtotal === null));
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
const modalImage = activeProduct.colorImages?.[selectedColor] || activeProduct.img;
modal.querySelector('[data-modal-image]').src = assetUrl(modalImage);
modal.querySelector('[data-modal-image]').alt = activeProduct.name;
    modal.querySelector('[data-modal-category]').textContent = activeProduct.cat || 'Warda Collection';
    modal.querySelector('#modalName').textContent = activeProduct.name;
    const price = getPrice(activeProduct);
    modal.querySelector('[data-modal-price]').textContent = price === null ? 'Price unavailable' : money(price);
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
    const quantity = Math.max(1, Math.min(MAX_QTY, Number(qty) || 1));
    if (found) found.qty = Math.min(MAX_QTY, (Number(found.qty) || 1) + quantity);
    else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.colorImages?.[color] || product.img, price: getPrice(product), qty: quantity });
    return saveBag(bag);
  }
  async function loadProducts() {
    try {
      const response = await fetch(assetUrl('products.json'), { cache: 'no-store' });
      if (!response.ok) throw new Error(`Could not load products (${response.status})`);
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Product catalogue is not a list');
      products = data.filter(item => item && item.id && item.name && item.img);
    } catch (error) {
      console.error('Could not load Warda Collection prices:', error);
      products = [];
    }
  }
  function enhancePrices() {
    document.querySelectorAll('.store-card,.product-card').forEach(card => {
      const title = card.querySelector('h3')?.textContent?.trim(); const product = products.find(entry => entry.name === title || card.textContent.includes(entry.name));
      if (!product) return;
      let price = card.querySelector('[data-card-price]') || card.querySelector('.store-card-price,.product-price');
      if (!price) { price = document.createElement('p'); price.className = 'store-card-price'; const copy = card.querySelector('.store-card-copy,.product-info'); copy?.insertBefore(price, copy.querySelector('p:nth-of-type(2)')); }
      if (price) {
        price.dataset.cardPrice = product.id;
        const value = getPrice(product) === null ? 'Price unavailable' : money(getPrice(product));
        if (price.textContent !== value) price.textContent = value;
      }
    });
  }
  function begin() {
    ensureCurrencySelect(); ensureDrawer(); ensureModal(); updateCount(); renderBag(); enhancePrices();
    document.querySelectorAll('[data-currency-select]').forEach(select => { select.value = currency; });
    document.querySelectorAll('[data-currency-select]').forEach(select => select.addEventListener('change', event => setCurrency(event.target.value)));
    try { if (sessionStorage.getItem('openWardsBag') === 'yes') { sessionStorage.removeItem('openWardsBag'); openBag(); } } catch { /* optional */ }
  }
  document.addEventListener('click', event => {
    const card = event.target.closest('.store-card,.product-card');
    const addButton = event.target.closest('[data-modal-add]');
    if (addButton) { event.preventDefault(); const status = document.querySelector('[data-modal-status]'); if (!selectedColor || !selectedSize) { status.textContent = 'Choose a colour and size before adding this style.'; return; } if (!addVariant(activeProduct, selectedColor, selectedSize, modalQty)) { status.textContent = 'Your selection could not be saved. Please check browser storage and try again.'; return; } document.getElementById('productModal').hidden = true; document.body.classList.remove('modal-open'); openBag(); return; }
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
  window.WardaCommerce = { formatPrice: money, getCurrency: () => currency, setCurrency, getBag, addVariant, openBag, closeBag };
})();
