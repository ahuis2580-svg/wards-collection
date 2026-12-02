/* Product catalogue, collection pages, and homepage */
const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const readBag = () => { try { const parsed = JSON.parse(localStorage.getItem('wardsBag') || '[]'); return Array.isArray(parsed) ? parsed : []; } catch { return []; } };

async function getProducts() {
  const response = await fetch('/products.json', { cache: 'no-store' });
  if (!response.ok) throw new Error('Could not load products');
  const data = await response.json();
  return Array.isArray(data) ? data : [];
}

const wideTopStyles = {
  Floral: ['WT-01', 'WT-03', 'WT-05', 'WT-13', 'WT-14', 'WT-17'],
  Everyday: ['WT-02', 'WT-11', 'WT-12', 'WT-15'],
  Flowing: ['WT-06', 'WT-09', 'WT-16'],
  'Statement / Occasion': ['WT-04', 'WT-07', 'WT-08', 'WT-10']
};
const timelessStyles = {
  Neutral: ['WC-001', 'WC-003', 'WC-005'],
  Monochrome: ['WC-002', 'WC-003'],
  'Capsule Essentials': ['WC-001', 'WC-004', 'WC-006']
};

function styleFor(product, collection) {
  if (collection === 'wide-tops') {
    return Object.entries(wideTopStyles).find(([, ids]) => ids.includes(product.id))?.[0] || '';
  }
  if (collection === 'longer-styles') {
    if (product.cat === 'Dresses') return 'Maxi Dresses';
    if (product.cat === 'Abayas') return 'Abayas';
    if (product.cat === 'Outerwear') return 'Long Coats';
    if (product.cat === 'Co-Ords') return 'Tunic / Co-Ord Sets';
    return '';
  }
  if (collection === 'timeless') {
    return Object.entries(timelessStyles).find(([, ids]) => ids.includes(product.id))?.[0] || '';
  }
  return '';
}

function productsForCollection(products, collection) {
  if (collection === 'wide-tops') return products.filter(product => product.cat === 'Wide Tops');
  if (collection === 'longer-styles') return products.filter(product => ['Dresses', 'Abayas', 'Outerwear', 'Co-Ords'].includes(product.cat));
  if (collection === 'timeless') return products.filter(product => ['WC-001', 'WC-002', 'WC-003', 'WC-004', 'WC-005', 'WC-006'].includes(product.id));
  return [];
}

function productCard(product, collection = '') {
  const id = encodeURIComponent(product.id);
  const colors = (product.colors || []).map(color => `<option value="${escapeHtml(color)}">${escapeHtml(color)}</option>`).join('');
  const sizes = (product.sizes || []).map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('');
  const style = collection ? styleFor(product, collection) : '';
  return `<article class="store-card" data-product-card data-style="${escapeHtml(style)}">
    <a class="store-card-image" href="/product.html?id=${id}" aria-label="View ${escapeHtml(product.name)}"><img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy" onerror="this.closest('.store-card').remove()"></a>
    <div class="store-card-copy">
      <p>${escapeHtml(style || product.cat || 'Warda Collection')}</p>
      <h3><a href="/product.html?id=${id}">${escapeHtml(product.name)}</a></h3>
      <p>${escapeHtml(product.desc || '')}</p>
      <label>Colour<select data-color="${escapeHtml(product.id)}" aria-label="Colour for ${escapeHtml(product.name)}">${colors || '<option value="Not specified">Not specified</option>'}</select></label>
      <label>Size<select data-size="${escapeHtml(product.id)}" aria-label="Size for ${escapeHtml(product.name)}">${sizes || '<option value="Not specified">Not specified</option>'}</select></label>
      <div class="store-card-actions"><button type="button" class="store-add" data-store-add="${escapeHtml(product.id)}">Add to bag</button><a href="/product.html?id=${id}">View design details</a></div>
      <span class="store-status" role="status" aria-live="polite"></span>
    </div>
  </article>`;
}

function wireAddToBag(container, products) {
  container.querySelectorAll('[data-store-add]').forEach(button => {
    button.addEventListener('click', () => {
      const product = products.find(item => item.id === button.dataset.storeAdd);
      if (!product) return;
      const card = button.closest('.store-card');
      const color = card?.querySelector(`[data-color="${CSS.escape(product.id)}"]`)?.value;
      const size = card?.querySelector(`[data-size="${CSS.escape(product.id)}"]`)?.value;
      if (!color || !size) {
        if (card) card.querySelector('.store-status').textContent = 'Please choose a colour and size first.';
        return;
      }
      const bag = readBag();
      const variantId = `${product.id}|${color}|${size}`;
      const existing = bag.find(item => item.variantId === variantId);
      if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
      else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.img, qty: 1 });
      try {
        localStorage.setItem('wardsBag', JSON.stringify(bag));
        const status = card?.querySelector('.store-status');
        if (status) status.textContent = `${product.name} (${color}, size ${size}) added to your bag.`;
        const count = document.querySelector('#bagCount,.bag-count');
        if (count) count.textContent = bag.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
        sessionStorage.setItem('openWardsBag', 'yes');
        window.setTimeout(() => window.location.reload(), 350);
      } catch { alert('Your browser could not save the bag. Please check your storage settings and try again.'); }
    });
  });
}

function renderCatalog(products) {
  const container = document.getElementById('homeCatalog');
  if (!container) return;
  const wideTops = products.filter(product => product.cat === 'Wide Tops');
  if (!wideTops.length) { container.innerHTML = '<p>No Wide Tops are available right now. Please check back soon.</p>'; return; }
  container.innerHTML = wideTops.map(product => productCard(product)).join('');
  wireAddToBag(container, wideTops);
}

function renderCollection(products) {
  const section = document.querySelector('[data-collection-page]');
  if (!section) return;
  const collection = section.dataset.collectionPage;
  const container = section.querySelector('[data-collection-products]');
  const filters = section.querySelector('[data-collection-filters]');
  const count = section.querySelector('[data-results-count]');
  const items = productsForCollection(products, collection);
  if (!container) return;
  if (!items.length) {
    container.innerHTML = '<p class="collection-empty">New designs for this collection are coming soon.</p>';
    if (filters) filters.hidden = true;
    if (count) count.textContent = '0 designs';
    return;
  }
  const possibleStyles = collection === 'wide-tops' ? Object.keys(wideTopStyles) : collection === 'longer-styles' ? ['Maxi Dresses', 'Abayas', 'Long Coats', 'Tunic / Co-Ord Sets'] : Object.keys(timelessStyles);
  const styles = ['All styles', ...possibleStyles.filter(style => items.some(product => styleFor(product, collection) === style))];
  let selected = 'All styles';
  if (filters) {
    filters.innerHTML = styles.map((style, index) => `<button type="button" class="collection-filter" data-style-filter="${escapeHtml(style)}" aria-pressed="${index === 0 ? 'true' : 'false'}">${escapeHtml(style)}</button>`).join('');
    filters.querySelectorAll('[data-style-filter]').forEach(button => button.addEventListener('click', () => {
      selected = button.dataset.styleFilter;
      filters.querySelectorAll('[data-style-filter]').forEach(option => option.setAttribute('aria-pressed', String(option === button)));
      draw();
    }));
  }
  function draw() {
    const visible = selected === 'All styles' ? items : items.filter(product => styleFor(product, collection) === selected);
    container.innerHTML = visible.map(product => productCard(product, collection)).join('');
    if (count) count.textContent = `${visible.length} ${visible.length === 1 ? 'design' : 'designs'}`;
    wireAddToBag(container, visible);
  }
  draw();
}

function buildProductSitemap(products) {
  const list = document.querySelector('[data-product-sitemap]');
  if (list) list.innerHTML = products.map(product => `<li><a href="/product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a> — ${escapeHtml(product.cat || 'Collection')}</li>`).join('');
}

document.addEventListener('DOMContentLoaded', async () => {
  try {
    const products = await getProducts();
    renderCatalog(products);
    renderCollection(products);
    buildProductSitemap(products);
  } catch (error) {
    const catalog = document.getElementById('homeCatalog');
    if (catalog) catalog.innerHTML = '<p>We could not load the designs. Please refresh the page shortly.</p>';
    const collection = document.querySelector('[data-collection-products]');
    if (collection) collection.innerHTML = '<p class="collection-empty">We could not load these designs. Please refresh the page shortly.</p>';
    console.error(error);
  }
  if (sessionStorage.getItem('openWardsBag') === 'yes') {
    sessionStorage.removeItem('openWardsBag');
    document.querySelector('[data-bag-open]')?.click();
  }
});
