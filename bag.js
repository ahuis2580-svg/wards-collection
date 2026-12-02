/* Shared bag safeguards and UI. Prices are intentionally not invented; the catalogue currently has no price fields. */
(() => {
  'use strict';
  const KEY = 'wardsBag';
  const MAX_QTY = 99;
  let catalogue = null;

  const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const getBag = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(value) ? value : [];
    } catch { return []; }
  };
  const saveBag = bag => {
    try { localStorage.setItem(KEY, JSON.stringify(bag)); }
    catch { announce('Your browser could not save the shopping bag. Check your storage settings and try again.'); return false; }
    updateCount(bag);
    renderBag(bag);
    return true;
  };
  const updateCount = bag => {
    const count = bag.reduce((total, item) => total + Math.max(0, Math.min(MAX_QTY, Number(item.qty) || 0)), 0);
    document.querySelectorAll('.bag-count,#bagCount,[data-bag-count]').forEach(node => { node.textContent = String(count); });
  };
  function announce(message) {
    let status = document.getElementById('bagAnnouncement');
    if (!status) {
      status = document.createElement('p');
      status.id = 'bagAnnouncement';
      status.className = 'bag-announcement';
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      document.body.appendChild(status);
    }
    status.textContent = message;
    status.classList.add('visible');
    clearTimeout(status._timer);
    status._timer = setTimeout(() => status.classList.remove('visible'), 3600);
  }
  async function getProducts() {
    if (!catalogue) {
      catalogue = fetch('/products.json', { cache: 'no-store' }).then(response => {
        if (!response.ok) throw new Error('Product catalogue unavailable');
        return response.json();
      }).then(data => {
        if (!Array.isArray(data)) throw new Error('Invalid product catalogue');
        return data.filter(product => product && product.id && product.name && product.img);
      }).catch(error => { catalogue = null; throw error; });
    }
    return catalogue;
  }
  const priceText = product => {
    const price = product && product.price;
    if (typeof price === 'number' && Number.isFinite(price) && price >= 0) return `£${price.toFixed(2)}`;
    if (typeof price === 'string' && price.trim()) return escape(price.trim());
    return 'Price to be confirmed';
  };
  function ensureDrawer() {
    let root = document.getElementById('bagRoot');
    if (!root) { root = document.createElement('div'); root.id = 'bagRoot'; document.body.appendChild(root); }
    if (!root.querySelector('.bag-drawer')) {
      root.insertAdjacentHTML('beforeend', '<div class="drawer-backdrop" data-bag-backdrop></div><aside class="bag-drawer" aria-label="Shopping bag" aria-modal="true" role="dialog" aria-hidden="true"><div class="baghead"><h2>Your Bag <span class="bag-drawer-count"></span></h2><button class="bag-close" type="button" data-bag-close aria-label="Close bag">×</button></div><div class="bag-items" id="bagItems"></div><div class="bagfoot"><p class="bag-price-note">Prices, stock and delivery charges are confirmed before an order is accepted. Online payment is not available.</p><div class="bag-totals"><p><span>Subtotal</span><strong data-bag-subtotal>Price to be confirmed</strong></p><p><span>Total</span><strong data-bag-total>Price to be confirmed</strong></p></div><button id="availabilityBtn" class="btn dark" type="button">Request availability</button></div></aside>');
    }
    return root;
  }
  function renderBag(bag = getBag()) {
    const root = ensureDrawer();
    const list = root.querySelector('#bagItems');
    const itemCount = bag.reduce((sum, item) => sum + (Number(item.qty) || 0), 0);
    const countText = root.querySelector('.bag-drawer-count');
    if (countText) countText.textContent = itemCount ? `(${itemCount})` : '';
    if (!list) return;
    if (!bag.length) {
      list.innerHTML = '<p class="bag-empty">Your bag is empty. Your selected styles will appear here.</p>';
    } else {
      list.innerHTML = bag.map((item, index) => {
        const key = item.variantId || `${item.id}|${item.color || ''}|${item.size || ''}`;
        const qty = Math.max(1, Math.min(MAX_QTY, Number(item.qty) || 1));
        return `<article class="bag-item" data-bag-key="${escape(key)}"><img src="/${escape(item.img)}" alt="${escape(item.name)}" loading="lazy"><div class="bag-item-copy"><h3>${escape(item.name)}</h3><p>${escape(item.color || 'Colour not specified')}${item.size ? ` · Size ${escape(item.size)}` : ''}</p><p class="bag-line-price">${priceText(item)}${item.price == null ? '' : ` · Qty ${qty}`}</p><div class="qty-controls" aria-label="Quantity for ${escape(item.name)}"><button type="button" data-bag-minus="${escape(key)}" aria-label="Decrease ${escape(item.name)} quantity" ${qty <= 1 ? 'disabled' : ''}>−</button><span aria-live="polite">${qty}</span><button type="button" data-bag-plus="${escape(key)}" aria-label="Increase ${escape(item.name)} quantity" ${qty >= MAX_QTY ? 'disabled' : ''}>+</button></div><button class="remove-btn" type="button" data-bag-remove="${escape(key)}">Remove</button></div></article>`;
      }).join('');
    }
    root.querySelectorAll('.bag-item img').forEach(image => image.addEventListener('error', () => {
      image.alt = `${image.alt} (image unavailable)`;
      image.removeAttribute('src');
    }, { once: true }));
    const subtotal = root.querySelector('[data-bag-subtotal]');
    const total = root.querySelector('[data-bag-total]');
    const allPriced = bag.length && bag.every(item => Number.isFinite(Number(item.price)) && Number(item.price) >= 0);
    const sum = allPriced ? bag.reduce((value, item) => value + Number(item.price) * Number(item.qty), 0) : null;
    if (subtotal) subtotal.textContent = sum === null ? (bag.length ? 'Price to be confirmed' : '£0.00') : `£${sum.toFixed(2)}`;
    if (total) total.textContent = sum === null ? (bag.length ? 'Price to be confirmed' : '£0.00') : `£${sum.toFixed(2)}`;
    updateCount(bag);
  }
  function openBag() {
    const root = ensureDrawer();
    const drawer = root.querySelector('.bag-drawer');
    const backdrop = root.querySelector('.drawer-backdrop');
    renderBag();
    drawer?.classList.add('open');
    drawer?.setAttribute('aria-hidden', 'false');
    backdrop?.classList.add('open');
    document.body.classList.add('bag-open');
    root.querySelector('[data-bag-close]')?.focus();
  }
  function closeBag() {
    const root = document.getElementById('bagRoot');
    const drawer = root?.querySelector('.bag-drawer');
    drawer?.classList.remove('open');
    drawer?.setAttribute('aria-hidden', 'true');
    root?.querySelector('.drawer-backdrop')?.classList.remove('open');
    document.body.classList.remove('bag-open');
  }
  async function addProduct(productId, card) {
    let products;
    try { products = await getProducts(); } catch { announce('Could not verify product availability. Please try again.'); return; }
    const product = products.find(entry => String(entry.id) === String(productId));
    if (!product) { announce('This product is no longer available.'); return; }
    const colorSelect = card?.querySelector('[data-color], [data-product-color], #detailColor');
    const sizeSelect = card?.querySelector('[data-size], [data-product-size], #detailSize');
    const color = colorSelect?.value;
    const size = sizeSelect?.value;
    if (!Array.isArray(product.colors) || !product.colors.includes(color) || !Array.isArray(product.sizes) || !product.sizes.includes(size)) {
      announce('Choose an available colour and size before adding this item.');
      card?.querySelector('.store-status')?.replaceChildren(document.createTextNode('Please choose an available colour and size.'));
      return;
    }
    const bag = getBag();
    const variantId = `${product.id}|${color}|${size}`;
    const existing = bag.find(item => (item.variantId || `${item.id}|${item.color}|${item.size}`) === variantId);
    if (existing) {
      if ((Number(existing.qty) || 1) >= MAX_QTY) { announce(`Maximum quantity is ${MAX_QTY}.`); return; }
      existing.qty = (Number(existing.qty) || 1) + 1;
    } else {
      bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.img, price: product.price, qty: 1 });
    }
    if (saveBag(bag)) {
      announce(`${product.name} added to your bag (${color}, size ${size}).`);
      openBag();
    }
  }
  function bagAction(action, key) {
    const bag = getBag();
    const item = bag.find(entry => (entry.variantId || `${entry.id}|${entry.color || ''}|${entry.size || ''}`) === key || String(entry.id) === key);
    if (!item) return;
    const name = item.name || 'Item';
    if (action === 'remove') {
      const updated = bag.filter(entry => entry !== item);
      saveBag(updated);
      announce(`${name} removed from your bag.`);
      return;
    }
    const qty = Number(item.qty) || 1;
    if (action === 'minus') {
      if (qty <= 1) return;
      item.qty = Math.max(1, qty - 1);
    } else {
      if (qty >= MAX_QTY) { announce(`Maximum quantity is ${MAX_QTY}.`); return; }
      item.qty = Math.min(MAX_QTY, qty + 1);
    }
    saveBag(bag);
    announce(`${name} quantity updated to ${item.qty}.`);
  }
  function synchronizeLegacyBag() {
    const products = Array.isArray(window.wardsProducts) ? window.wardsProducts : [];
    if (!products.length) return;
    const bag = getBag();
    let changed = false;
    const normalized = bag.map(item => {
      const product = products.find(entry => String(entry.id) === String(item.id));
      if (!product) return item;
      const next = { ...item, name: product.name, img: product.img, cat: product.cat, price: product.price, qty: Math.max(1, Math.min(MAX_QTY, Math.floor(Number(item.qty) || 1))) };
      changed ||= next.name !== item.name || next.img !== item.img || next.price !== item.price || next.qty !== item.qty;
      return next;
    });
    if (changed) saveBag(normalized);
  }
  document.addEventListener('click', event => {
    const addButton = event.target.closest('[data-store-add], [data-add], #detailAdd');
    if (addButton) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const card = addButton.closest('.store-card, .product-card, #productDetail') || document;
      const id = addButton.dataset.storeAdd || addButton.dataset.add || new URLSearchParams(location.search).get('id');
      addProduct(id, card);
      return;
    }
    const minus = event.target.closest('[data-bag-minus], [data-minus]');
    const plus = event.target.closest('[data-bag-plus], [data-plus]');
    const remove = event.target.closest('[data-bag-remove], [data-remove]');
    if (minus || plus || remove) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const button = minus || plus || remove;
      bagAction(minus ? 'minus' : plus ? 'plus' : 'remove', button.dataset.bagMinus || button.dataset.bagPlus || button.dataset.bagRemove || button.dataset.minus || button.dataset.plus || button.dataset.remove);
      return;
    }
    if (event.target.closest('[data-bag-open]')) { event.preventDefault(); event.stopImmediatePropagation(); openBag(); return; }
    if (event.target.closest('[data-bag-close]') || event.target.matches('[data-bag-backdrop]')) { event.preventDefault(); closeBag(); }
  }, true);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') closeBag(); });
  window.addEventListener('storage', event => { if (event.key === KEY) renderBag(); });
  document.addEventListener('DOMContentLoaded', () => {
    ensureDrawer();
    renderBag();
    synchronizeLegacyBag();
    if (typeof window.renderBag === 'function') window.renderBag = renderBag;
    if (typeof window.addToBag === 'function') window.addToBag = (product, color, size) => {
      const colorSelect = document.querySelector('#detailColor');
      const sizeSelect = document.querySelector('#detailSize');
      if (colorSelect) colorSelect.value = color || '';
      if (sizeSelect) sizeSelect.value = size || '';
      addProduct(product?.id, document.getElementById('productDetail') || document);
    };
    try { if (sessionStorage.getItem('openWardsBag') === 'yes') { sessionStorage.removeItem('openWardsBag'); openBag(); } } catch { /* Optional convenience only. */ }
  });
})();
