const BAG_KEY = 'wardsBag';
let bag = [];
try {
  bag = JSON.parse(localStorage.getItem(BAG_KEY) || '[]');
  if (!Array.isArray(bag)) bag = [];
} catch (error) {
  bag = [];
}
let wardsProducts = [];
const SITE_BASE = new URL('.', document.currentScript.src).pathname;
const assetUrl = path => /^https?:\/\//i.test(String(path))
  ? String(path)
  : new URL(String(path || '').replace(/^\/+/, ''), new URL(SITE_BASE, location.origin)).href;
const escapeHtml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[char]));

function updateBagCount() {
  if (window.WardaCommerce) return;
  const count = bag.reduce((total, item) => total + (Number(item.qty) || 1), 0);
  document.querySelectorAll('.bag-count,#bagCount').forEach(element => {
    element.textContent = count;
  });
}

function saveBag() {
  if (window.WardaCommerce) return;
  localStorage.setItem(BAG_KEY, JSON.stringify(bag));
  updateBagCount();
  renderBag();
}

function addToBag(product, color, size) {
  if (window.WardaCommerce?.addVariant) {
    if (window.WardaCommerce.addVariant(product, color, size)) window.WardaCommerce.openBag();
    return;
  }
  const selectedColor = color || (product.colors || [])[0] || 'Not specified';
  const selectedSize = size || (product.sizes || [])[0] || 'Not specified';
  const variantId = `${product.id}|${selectedColor}|${selectedSize}`;
  const existing = bag.find(item => item.variantId === variantId);
  if (existing) existing.qty = Math.min(99, (Number(existing.qty) || 1) + 1);
  else bag.push({
    id: product.id,
    variantId,
    name: product.name,
    cat: product.cat,
    img: product.colorImages?.[selectedColor] || product.img,
    color: selectedColor,
    size: selectedSize,
    price: Number(product.price),
    qty: 1
  });
  saveBag();
  openBag();
}

function changeQty(id, difference) {
  if (window.WardaCommerce) return;
  const item = bag.find(entry => entry.variantId === id || entry.id === id);
  if (!item) return;
  item.qty = (item.qty || 1) + difference;
  if (item.qty < 1) bag = bag.filter(entry => entry.variantId !== id && entry.id !== id);
  saveBag();
}

function removeFromBag(id) {
  if (window.WardaCommerce) return;
  bag = bag.filter(entry => entry.variantId !== id && entry.id !== id);
  saveBag();
}

async function loadProducts() {
  try {
    const response = await fetch(SITE_BASE + 'products.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load products.json');
    wardsProducts = await response.json();
    if (!Array.isArray(wardsProducts)) wardsProducts = [];
    wardsProducts.sort((a, b) => (a.id.startsWith('WC') ? -1 : 1) - (b.id.startsWith('WC') ? -1 : 1));
    return wardsProducts;
  } catch (error) {
    console.error('Could not load Warda Collection products:', error);
    wardsProducts = [];
    return wardsProducts;
  }
}

function productCard(product) {
  const options = items => (items || []).map(item => `<option value="${escapeHtml(item)}">${escapeHtml(item)}</option>`).join('');
  return `<article class="product-card">
    <a href="${SITE_BASE}product.html?id=${encodeURIComponent(product.id)}">
<img src="${escapeHtml(assetUrl(product.img))}" alt="${escapeHtml(product.name)}" loading="lazy">
      <div class="product-info"><p class="product-category">${escapeHtml(product.cat || '')}</p><h3>${escapeHtml(product.name)}</h3><p>${escapeHtml(product.desc || '')}</p></div>
    </a>
    <div class="product-options">
      <label>Colour <select data-product-color="${escapeHtml(product.id)}"><option value="">Choose colour</option>${options(product.colors)}</select></label>
      <label>Size <select data-product-size="${escapeHtml(product.id)}"><option value="">Choose size</option>${options(product.sizes)}</select></label>
    </div>
    <div class="product-actions"><button class="add-bag-btn" data-add="${escapeHtml(product.id)}">Add to Bag</button><a class="view-btn" href="${SITE_BASE}product.html?id=${encodeURIComponent(product.id)}">View</a></div>
  </article>`;
}

function renderProducts(container, items) {
  if (!container) return;
  container.innerHTML = items.map(productCard).join('');
  container.querySelectorAll('[data-add]').forEach(button => {
    button.onclick = () => {
      const product = wardsProducts.find(entry => entry.id === button.dataset.add);
      if (!product) return;
      const card = button.closest('.product-card');
      const color = card?.querySelector('[data-product-color]')?.value;
      const size = card?.querySelector('[data-product-size]')?.value;
      if (!color || !size) { alert('Please choose a colour and size.'); return; }
      addToBag(product, color, size);
    };
  });
}

function injectMenuStyles() {
  if (document.getElementById('wc-menu-styles')) return;
  const style = document.createElement('style');
  style.id = 'wc-menu-styles';
  style.textContent = `
    header[data-site-header] {
      display: block !important;
      position: sticky !important;
      top: 0 !important;
      z-index: 900 !important;
      background: rgba(250, 248, 244, 0.96) !important;
      backdrop-filter: blur(10px) !important;
      -webkit-backdrop-filter: blur(10px) !important;
      border-bottom: 1px solid #E7DFD3 !important;
      color: #181715 !important;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif !important;
    }
   .wc-header-inner {
      position: relative;
      max-width: 1440px;
      margin: 0 auto;
      padding: 0 16px;
      height: 80px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      box-sizing: border-box;
    }
    .wc-header-left {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-shrink: 0;
    }
    .wc-icon-btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      padding: 0;
      border: 0;
      background: transparent;
      color: #181715;
      cursor: pointer;
      position: relative;
      text-decoration: none;
      transition: background-color 0.2s ease;
    }
    .wc-icon-btn:hover { background: #F3EFE7; }
    .wc-menu-btn { margin-left: -6px; width: 44px; height: 44px; }
    .wc-brand {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      text-decoration: none;
      line-height: 1;
    }
    .wc-brand-logo {
      display: block;
      height: 58px;
      width: auto;
      max-width: 165px;
      object-fit: contain;
    }
    @media (max-width: 1023px) {
      .wc-brand {
        position: absolute;
        left: 50%;
        transform: translateX(-50%);
      }
      .wc-brand-logo {
        height: 60px;
        max-width: 155px;
      }
    }
    .wc-nav {
      display: none;
      align-items: center;
      justify-content: center;
      gap: 24px;
      font-size: 13px;
      font-weight: 500;
      color: #575049;
    }
    .wc-nav a, .wc-nav-trigger {
      color: #575049;
      text-decoration: none;
      white-space: nowrap;
      padding: 4px 0;
      border-bottom: 1px solid transparent;
      background: transparent;
      border-top: 0;
      border-left: 0;
      border-right: 0;
      font: inherit;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 4px;
      transition: color 0.2s ease, border-color 0.2s ease;
    }
    .wc-nav a:hover, .wc-nav a.is-active, .wc-nav-trigger:hover {
      color: #181715;
      border-bottom-color: #181715;
    }
    .wc-dropdown { position: relative; }
    .wc-dropdown-panel {
      display: none;
      position: absolute;
      left: 0;
      top: 100%;
      padding-top: 8px;
      width: 235px;
      z-index: 950;
    }
    .wc-dropdown.is-open .wc-dropdown-panel,
    .wc-dropdown:hover .wc-dropdown-panel { display: block; }
    .wc-dropdown-card {
      background: #FFFFFF;
      border: 1px solid #E7DFD3;
      box-shadow: 0 10px 30px rgba(24, 23, 21, 0.1);
      padding: 8px 0;
    }
    .wc-dropdown-card a {
      display: block;
      padding: 9px 16px;
      font-size: 13px;
      color: #575049;
      border-bottom: 0 !important;
    }
    .wc-dropdown-card a:hover {
      background: #FAF8F4;
      color: #181715;
    }
    .wc-dropdown-card a.wc-dd-lead {
      font-weight: 600;
      color: #181715;
      border-bottom: 1px solid #F3EFE7 !important;
      margin-bottom: 4px;
      padding-bottom: 10px;
    }
    .wc-header-right {
      display: flex;
      align-items: center;
      gap: 4px;
      flex-shrink: 0;
    }
    .wc-badge {
      position: absolute;
      top: 5px;
      right: 4px;
      min-width: 16px;
      height: 16px;
      padding: 0 4px;
      background: #181715;
      color: #FFFFFF;
      font-size: 10px;
      line-height: 16px;
      text-align: center;
      font-variant-numeric: tabular-nums;
      box-sizing: border-box;
    }
    .wc-search-panel {
      display: none;
      border-top: 1px solid #E7DFD3;
      background: #FFFFFF;
      padding: 16px;
    }
    .wc-search-panel.is-open { display: block; }
    .wc-search-form {
      max-width: 820px;
      margin: 0 auto;
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .wc-search-form input {
      flex: 1;
      min-width: 0;
      border: 0;
      border-bottom: 1px solid #E7DFD3;
      padding: 8px 4px;
      font-size: 14px;
      color: #181715;
      background: transparent;
      outline: none;
    }
    .wc-search-form input:focus { border-bottom-color: #181715; }
    .wc-search-submit {
      padding: 9px 16px;
      background: #181715;
      color: #FFFFFF;
      border: 0;
      font-size: 12px;
      font-weight: 500;
      cursor: pointer;
    }
    #wcMobileDrawer {
      position: fixed;
      inset: 0;
      z-index: 9999;
      display: none;
      height: 100dvh;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    }
    #wcMobileDrawer.is-open { display: flex; }
    .wc-drawer-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(24, 23, 21, 0.45);
      backdrop-filter: blur(2px);
    }
    .wc-drawer-panel {
      position: relative;
      z-index: 1;
      width: 100%;
      max-width: 320px;
      height: 100dvh;
      overflow-y: auto;
      background: #FAF8F4;
      border-right: 1px solid #E7DFD3;
      box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
      display: flex;
      flex-direction: column;
    }
    .wc-drawer-head {
      height: 64px;
      padding: 0 20px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid #E7DFD3;
      flex-shrink: 0;
    }
    .wc-drawer-head span {
      font-family: 'Cormorant Garamond', Georgia, serif;
      font-size: 21px;
      font-weight: 500;
      letter-spacing: 0.04em;
      color: #181715;
    }
    .wc-drawer-nav {
      padding: 16px 20px;
      flex: 1;
    }
    .wc-drawer-link {
      display: block;
      padding: 12px 0;
      font-size: 16px;
      font-weight: 500;
      color: #181715;
      text-decoration: none;
      border-bottom: 1px solid #EFE9DF;
    }
    .wc-drawer-acc { border-bottom: 1px solid #EFE9DF; }
    .wc-drawer-acc-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .wc-drawer-acc-row a {
      flex: 1;
      padding: 12px 0;
      font-size: 16px;
      font-weight: 500;
      color: #181715;
      text-decoration: none;
    }
    .wc-drawer-sub {
      display: none;
      padding: 0 0 12px 14px;
    }
    .wc-drawer-sub.is-open { display: block; }
    .wc-drawer-sub a {
      display: block;
      padding: 7px 0;
      font-size: 14px;
      color: #575049;
      text-decoration: none;
    }
    .wc-drawer-foot {
      padding: 16px 20px;
      background: #F3EFE7;
      border-top: 1px solid #E7DFD3;
      display: flex;
      flex-direction: column;
      gap: 10px;
      flex-shrink: 0;
    }
    .wc-drawer-foot a, .wc-drawer-foot button {
      background: transparent;
      border: 0;
      padding: 4px 0;
      text-align: left;
      font-size: 14px;
      font-weight: 500;
      color: #181715;
      text-decoration: none;
      cursor: pointer;
    }
    @media (min-width: 1024px) {
      .wc-header-inner { padding: 0 40px; }
      .wc-brand { font-size: 26px; }
      .wc-menu-btn { display: none !important; }
      .wc-nav { display: flex !important; }
    }
  `;
  document.head.appendChild(style);
}

function buildShell() {
  injectMenuStyles();
  if (!document.querySelector('link[rel="icon"]')) {
    const icon = document.createElement('link');
    icon.rel = 'icon';
    icon.type = 'image/svg+xml';
    icon.href = `${SITE_BASE}favicon.svg`;
    document.head.append(icon);
  }

  const path = location.pathname.toLowerCase();
  const isHome = path === '/' || path.endsWith('/index.html');
  const activeClass = match => (match ? 'is-active' : '');

  const header = document.querySelector('[data-site-header]');
  if (header) {
    header.innerHTML = `
      <div class="wc-header-inner">
        <div class="wc-header-left">
          <button type="button" class="wc-icon-btn wc-menu-btn" data-wc-menu-open aria-label="Open navigation menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          </button>
          <a class="wc-brand" href="${SITE_BASE}index.html" aria-label="Warda Collection"><img class="wc-brand-logo" src="${SITE_BASE}gold-logo.png.PNG" alt="Warda Collection — Modesty. Refined."></a>
        </div>

        <nav class="wc-nav" aria-label="Main navigation">
          <a href="${SITE_BASE}index.html" class="${activeClass(isHome)}">Home</a>
          <a href="${SITE_BASE}new-arrivals.html" class="${activeClass(path.includes('new-arrivals'))}">New Arrivals</a>

          <div class="wc-dropdown" data-wc-dropdown>
            <a href="${SITE_BASE}shop.html" class="${activeClass(path.includes('shop') || path.includes('product'))}">Shop <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="6 9 12 15 18 9"/></svg></a>
            <div class="wc-dropdown-panel">
              <div class="wc-dropdown-card">
                <a class="wc-dd-lead" href="${SITE_BASE}shop.html">All Modest Wear</a>
                <a href="${SITE_BASE}longer-styles.html">Long Abayas</a>
                <a href="${SITE_BASE}timeless.html">Timeless Collection</a>
                <a href="${SITE_BASE}wide-tops.html">Wide Tops</a>
                <a href="${SITE_BASE}new-arrivals.html">New Arrivals</a>
              </div>
            </div>
          </div>

          <div class="wc-dropdown" data-wc-dropdown>
            <a href="${SITE_BASE}collections.html" class="${activeClass(path.includes('collections'))}">Collections <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="6 9 12 15 18 9"/></svg></a>
            <div class="wc-dropdown-panel">
              <div class="wc-dropdown-card">
                <a class="wc-dd-lead" href="${SITE_BASE}collections.html">Explore All Collections</a>
                <a href="${SITE_BASE}longer-styles.html">Long Abaya Collection</a>
                <a href="${SITE_BASE}timeless.html">Timeless Collection</a>
                <a href="${SITE_BASE}wide-tops.html">Wide Tops</a>
                <a href="${SITE_BASE}lookbook.html">Lookbook</a>
              </div>
            </div>
          </div>

          <a href="${SITE_BASE}timeless.html" class="${activeClass(path.includes('timeless'))}">Timeless</a>
          <a href="${SITE_BASE}lookbook.html" class="${activeClass(path.includes('lookbook'))}">Lookbook</a>
          <a href="${SITE_BASE}faq.html" class="${activeClass(path.includes('faq'))}">FAQ</a>
          <a href="${SITE_BASE}contact.html" class="${activeClass(path.includes('contact'))}">Contact Us</a>
        </nav>

        <div class="wc-header-right">
          <button type="button" class="wc-icon-btn" data-wc-search-toggle aria-label="Search store" aria-expanded="false">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          </button>
          <button type="button" class="wc-icon-btn" data-bag-open aria-label="Open shopping bag">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>
            <span class="wc-badge bag-count" id="bagCount">0</span>
          </button>
        </div>
      </div>

      <section class="wc-search-panel" id="wcSearchPanel" aria-label="Store search">
        <form class="wc-search-form" id="wcSearchForm">
          <input type="search" id="wcSearchInput" placeholder="Search abayas, kaftans, wide tops, taupe, ivory..." aria-label="Search Warda Collection products">
          <button type="submit" class="wc-search-submit">Search</button>
          <button type="button" class="wc-icon-btn" data-wc-search-close aria-label="Close search">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </form>
      </section>
    `;
  }

  let mobileDrawer = document.getElementById('wcMobileDrawer');
  if (!mobileDrawer) {
    mobileDrawer = document.createElement('div');
    mobileDrawer.id = 'wcMobileDrawer';
    mobileDrawer.setAttribute('role', 'dialog');
    mobileDrawer.setAttribute('aria-modal', 'true');
    mobileDrawer.setAttribute('aria-label', 'Mobile navigation');
    mobileDrawer.innerHTML = `
      <div class="wc-drawer-backdrop" data-wc-menu-close></div>
      <div class="wc-drawer-panel">
        <div class="wc-drawer-head">
          <span>Warda Collection</span>
          <button type="button" class="wc-icon-btn" data-wc-menu-close aria-label="Close navigation menu">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
          </button>
        </div>
        <nav class="wc-drawer-nav" aria-label="Mobile navigation">
          <a class="wc-drawer-link" href="${SITE_BASE}index.html">Home</a>
          <a class="wc-drawer-link" href="${SITE_BASE}new-arrivals.html">New Arrivals</a>
          <div class="wc-drawer-acc">
            <div class="wc-drawer-acc-row">
              <a href="${SITE_BASE}shop.html">Shop</a>
              <button type="button" class="wc-icon-btn" data-wc-sub-toggle aria-label="Expand shop categories" aria-expanded="false">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><polyline points="6 9 12 15 18 9"/></svg>
              </button>
            </div>
            <div class="wc-drawer-sub" id="wcDrawerSub">
              <a href="${SITE_BASE}shop.html">All Modest Wear</a>
              <a href="${SITE_BASE}longer-styles.html">Long Abayas</a>
              <a href="${SITE_BASE}timeless.html">Timeless Collection</a>
              <a href="${SITE_BASE}wide-tops.html">Wide Tops</a>
            </div>
          </div>
          <a class="wc-drawer-link" href="${SITE_BASE}collections.html">Collections</a> 
          <a class="wc-drawer-link" href="${SITE_BASE}winter-collection.html">Winter Collection</a>
<a class="wc-drawer-link" href="${SITE_BASE}scarves-sets.html">Scarves &amp; Sets</a>
          <a class="wc-drawer-link" href="${SITE_BASE}lookbook.html">Lookbook</a>
          <a class="wc-drawer-link" href="${SITE_BASE}size-guide.html">Size Guide</a>
          <a class="wc-drawer-link" href="${SITE_BASE}faq.html">FAQ</a>
          <a class="wc-drawer-link" href="${SITE_BASE}contact.html">Contact Us</a>
        </nav>
        <div class="wc-drawer-foot">
          <a href="${SITE_BASE}delivery-returns.html">Delivery &amp; Returns</a>
          <button type="button" data-wc-drawer-bag>Shopping Bag (<span class="bag-count">0</span>)</button>
        </div>
      </div>
    `;
    document.body.appendChild(mobileDrawer);
  }

  const closeMobile = () => mobileDrawer.classList.remove('is-open');
  document.querySelectorAll('[data-wc-menu-open]').forEach(btn => {
    btn.addEventListener('click', () => mobileDrawer.classList.add('is-open'));
  });
  mobileDrawer.querySelectorAll('[data-wc-menu-close], a').forEach(el => {
    el.addEventListener('click', closeMobile);
  });
  mobileDrawer.querySelector('[data-wc-sub-toggle]')?.addEventListener('click', btnEvent => {
    const sub = document.getElementById('wcDrawerSub');
    if (!sub) return;
    const expanded = sub.classList.toggle('is-open');
    btnEvent.currentTarget.setAttribute('aria-expanded', String(expanded));
  });
  mobileDrawer.querySelector('[data-wc-drawer-bag]')?.addEventListener('click', () => {
    closeMobile();
    openBag();
  });

  const searchToggle = document.querySelector('[data-wc-search-toggle]');
  const searchPanel = document.getElementById('wcSearchPanel');
  const searchInput = document.getElementById('wcSearchInput');
  const searchClose = document.querySelector('[data-wc-search-close]');
  const searchForm = document.getElementById('wcSearchForm');

  searchToggle?.addEventListener('click', () => {
    if (!searchPanel) return;
    const isOpen = searchPanel.classList.toggle('is-open');
    searchToggle.setAttribute('aria-expanded', String(isOpen));
    if (isOpen) window.setTimeout(() => searchInput?.focus(), 50);
  });
  searchClose?.addEventListener('click', () => {
    searchPanel?.classList.remove('is-open');
    searchToggle?.setAttribute('aria-expanded', 'false');
  });
  searchForm?.addEventListener('submit', event => {
    event.preventDefault();
    const q = (searchInput?.value || '').trim();
    if (!q) return;
    const shopSearch = document.getElementById('search');
    if (shopSearch) {
      shopSearch.value = q;
      shopSearch.dispatchEvent(new Event('input', { bubbles: true }));
      searchPanel?.classList.remove('is-open');
    } else {
      window.location.href = `${SITE_BASE}shop.html?q=${encodeURIComponent(q)}`;
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeMobile();
  });

  const footer = document.querySelector('[data-site-footer]');
  if (footer) {
    footer.innerHTML = `<footer class="site-footer"><div class="footer-grid">
      <div><h3>Warda Collection</h3><p>Timeless modest fashion, designed in the UK.</p><a class="footer-email" href="mailto:wardsugc@gmail.com">Email Us: wardsugc@gmail.com</a></div>
      <div><h3>Shop</h3><a href="${SITE_BASE}shop.html">Shop All</a><a href="${SITE_BASE}timeless.html">Timeless Collection</a><a href="${SITE_BASE}new-arrivals.html">New Arrivals</a><a href="${SITE_BASE}sitemap.html">Sitemap</a></div>
      <div><h3>Help</h3><a href="${SITE_BASE}delivery-returns.html">Delivery &amp; Returns</a><a href="${SITE_BASE}faq.html">FAQs</a><a href="${SITE_BASE}contact.html">Contact</a></div><a href="${SITE_BASE}ugc.html">UGC Portfolio</a>
      </div><div class="footer-bottom">© ${new Date().getFullYear()} Warda Collection</div></footer>`;
  }

  let bagRoot = document.getElementById('bagRoot');
  if (!bagRoot) {
    bagRoot = document.createElement('div');
    bagRoot.id = 'bagRoot';
    document.body.appendChild(bagRoot);
  }
  bagRoot.replaceChildren();
}

function renderBag() {
  if (window.WardaCommerce) return;
  const element = document.getElementById('bagItems');
  if (!element) return;
  if (!bag.length) { element.innerHTML = '<p>Your bag is empty.</p>'; return; }
  element.innerHTML = bag.map(item => {
    const key = item.variantId || item.id;
    return `<article class="bag-item"><img src="${escapeHtml(assetUrl(item.img))}" alt="${escapeHtml(item.name)}"><div><h3>${escapeHtml(item.name)}</h3><p>${escapeHtml(item.color || '')}${item.size ? ` · Size ${escapeHtml(item.size)}` : ''}</p><div class="qty-controls"><button data-minus="${escapeHtml(key)}" aria-label="Decrease quantity">−</button><span>${item.qty || 1}</span><button data-plus="${escapeHtml(key)}" aria-label="Increase quantity">+</button></div><button class="remove-btn" data-remove="${escapeHtml(key)}">Remove</button></div></article>`;
  }).join('');
  element.querySelectorAll('[data-minus]').forEach(button => button.onclick = () => changeQty(button.dataset.minus, -1));
  element.querySelectorAll('[data-plus]').forEach(button => button.onclick = () => changeQty(button.dataset.plus, 1));
  element.querySelectorAll('[data-remove]').forEach(button => button.onclick = () => removeFromBag(button.dataset.remove));
}

function openBag() {
  if (window.WardaCommerce) { window.WardaCommerce.openBag(); return; }
  document.querySelector('.bag-drawer')?.classList.add('open');
  document.querySelector('.drawer-backdrop')?.classList.add('open');
}

function closeBag() {
  if (window.WardaCommerce) { window.WardaCommerce.closeBag(); return; }
  document.querySelector('.bag-drawer')?.classList.remove('open');
  document.querySelector('.drawer-backdrop')?.classList.remove('open');
}

function initContactForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;
  form.onsubmit = event => {
    event.preventDefault?.();
    event.preventDefault();
    const data = new FormData(form);
    const subject = 'Warda Collection enquiry: ' + (data.get('subject') || 'General enquiry');
    const body = `Name: ${data.get('name')}\nEmail: ${data.get('email')}\n\n${data.get('message') || ''}`;
    window.location.href = `mailto:wardsugc@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };
}

async function initShop() {
  const container = document.getElementById('products');
  if (!container) return;
  await loadProducts();
  const category = document.getElementById('categoryFilter');
  const search = document.getElementById('search');
  const initialQuery = new URLSearchParams(location.search).get('q');
  if (search && initialQuery) search.value = initialQuery;
  const apply = () => {
    const selectedCategory = category?.value || 'All';
    const term = (search?.value || '').toLowerCase().trim();
    const items = wardsProducts.filter(product => (selectedCategory === 'All' || product.cat === selectedCategory) && (!term || [product.name, product.cat, product.desc, ...(product.colors || [])].join(' ').toLowerCase().includes(term)));
    renderProducts(container, items);
  };
  category?.addEventListener('change', apply);
  search?.addEventListener('input', apply);
  apply();
}

async function initHome() {
  const container = document.getElementById('homeProducts');
  if (!container) return;
  await loadProducts();
  renderProducts(container, wardsProducts.slice(0, 4));
}

async function initCollections() {
  const container = document.getElementById('collectionProducts');
  if (!container) return;
  await loadProducts();
  const mode = container.dataset.collection || 'all';
  const items = mode === 'timeless' || mode === 'wider'
    ? wardsProducts.filter(product => product.cat === 'Wide Tops')
    : mode === 'new'
      ? wardsProducts.filter(product => product.cat === 'Longer Styles')
      : wardsProducts;
  renderProducts(container, items);
}

async function initProduct() {
  const container = document.getElementById('productDetail');
  if (!container) return;
  await loadProducts();
  const id = new URLSearchParams(location.search).get('id');
  const product = wardsProducts.find(entry => entry.id === id);
  if (!product) {
    container.innerHTML = wardsProducts.length
      ? '<p role="status">Product not found. <a href="shop.html">Browse the collection</a>.</p>'
      : '<p role="alert">We could not load product details. Please refresh the page to try again.</p>';
    return;
  }
  document.title = `${product.name} | Warda Collection`;
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = product.desc || `${product.name} from Warda Collection.`;
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.href = `https://wardacollection.com/product.html?id=${encodeURIComponent(product.id)}`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: product.desc || '',
    image: assetUrl(product.img),
    sku: product.id,
    brand: { '@type': 'Brand', name: 'Warda Collection' },
    offers: {
      '@type': 'Offer',
      url: canonical?.href || `https://wardacollection.com/product.html?id=${encodeURIComponent(product.id)}`,
      priceCurrency: 'GBP',
      price: Number(product.price).toFixed(2)
    }
  };
  let productSchema = document.getElementById('productStructuredData');
  if (!productSchema) {
    productSchema = document.createElement('script');
    productSchema.id = 'productStructuredData';
    productSchema.type = 'application/ld+json';
    document.head.append(productSchema);
  }
  productSchema.textContent = JSON.stringify(structuredData);
  const colors = (product.colors || []).map(color => `<option value="${escapeHtml(color)}">${escapeHtml(color)}</option>`).join('');
  const sizes = (product.sizes || []).map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('');
  container.innerHTML = `<img id="detailImage" src="${escapeHtml(assetUrl(product.img))}" alt="${escapeHtml(product.name)}"><div class="detail-copy"><span class="eyebrow">${escapeHtml(product.cat)}</span><h1>${escapeHtml(product.name)}</h1><p>${escapeHtml(product.desc || '')}</p><p class="product-price"><strong>£${Number(product.price).toFixed(2)}</strong></p><div class="detail-options"><label>Colour<select id="detailColor"><option value="">Choose colour</option>${colors}</select></label><label>Size<select id="detailSize"><option value="">Choose size</option>${sizes}</select></label></div><div class="detail-meta"><div><strong>Colours</strong>${(product.colors || []).map(escapeHtml).join(', ')}</div><div><strong>Sizes</strong>${(product.sizes || []).map(escapeHtml).join(', ')}</div><div><strong>Reference</strong>${escapeHtml(product.id)}</div></div><button class="btn dark" id="detailAdd">Add to Bag</button></div>`;
  document.getElementById('detailColor')?.addEventListener('change', event => {
    const image = product.colorImages?.[event.target.value] || product.img;
    document.getElementById('detailImage').src = assetUrl(image);
  });
  document.getElementById('detailAdd').onclick = () => {
    const color = document.getElementById('detailColor')?.value;
    const size = document.getElementById('detailSize')?.value;
    if (!color || !size) { alert('Please choose a colour and size.'); return; }
    addToBag(product, color, size);
  };
}

document.addEventListener('DOMContentLoaded', () => {
  buildShell();
  updateBagCount();
  renderBag();
  document.querySelector('[data-bag-open]')?.addEventListener('click', openBag);
  document.querySelector('[data-bag-close]')?.addEventListener('click', closeBag);
  document.querySelector('[data-bag-backdrop]')?.addEventListener('click', closeBag);
  
  initContactForm();
  initShop();
  initHome();
  initCollections();
  initProduct();

  document.querySelectorAll('a[href*="longer-styles.html"] img').forEach(img => {
    img.src = 'signature-dress.jpg';
  });
  document.querySelectorAll('a[href*="timeless.html"] img').forEach(img => {
    img.src = 'mayfair-coord.jpg';
  });
});
