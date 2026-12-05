/* Product catalogue, collection pages, and homepage. Kept in a closure to avoid
   colliding with the global helpers declared by app.js. */
(() => {
  'use strict';

  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[char]));

  const readBag = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem('wardsBag') || '[]');
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  async function getProducts() {
    const response = await fetch('/products.json', { cache: 'no-store' });
    if (!response.ok) throw new Error(`Could not load products (${response.status})`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error('Product catalogue is not a list');
    return data.filter(product => product && product.id && product.name && product.img);
  }

  const wideTopStyles = {
    Floral: ['WT-01', 'WT-03', 'WT-05', 'WT-13', 'WT-14', 'WT-17'],
    Everyday: ['WT-02', 'WT-11', 'WT-12', 'WT-15'],
    Flowing: ['WT-06', 'WT-09', 'WT-16'],
    'Statement / Occasion': ['WT-04', 'WT-07', 'WT-08', 'WT-10']
  };

  const longerStylesMap = {
    'Maxi Dresses': ['LA-01', 'LA-05'],
    'Abayas': ['LA-03', 'LA-04', 'LA-06'],
    'Long Coats': ['LA-02']
  };

  const timelessStyles = {
    'Co-Ord Sets': ['TC-01', 'TC-03', 'TC-05'],
    'Abayas & Dresses': ['TC-02', 'TC-06'],
    'Outerwear': ['TC-04']
  };

  function styleFor(product, collection) {
    if (collection === 'wide-tops') {
      return Object.entries(wideTopStyles).find(([, ids]) => ids.includes(product.id))?.[0] || '';
    }
    if (collection === 'longer-styles') {
      return Object.entries(longerStylesMap).find(([, ids]) => ids.includes(product.id))?.[0] || '';
    }
    if (collection === 'timeless') {
      return Object.entries(timelessStyles).find(([, ids]) => ids.includes(product.id))?.[0] || '';
    }
    return '';
  }

  function sortByOrder(items) {
    return items.slice().sort((a, b) => Number(a.order || 999) - Number(b.order || 999));
  }

  function productsForCollection(products, collection) {
    if (collection === 'wide-tops') {
      return sortByOrder(products.filter(product => product.cat === 'Wide Tops'));
    }
    if (collection === 'longer-styles') {
      return sortByOrder(products.filter(product => product.cat === 'Long Abayas'));
    }
    if (collection === 'timeless') {
      return sortByOrder(products.filter(product => product.cat === 'Timeless'));
    }
    return [];
  }

  function formatPrice(price) {
    if (typeof price === 'number' && Number.isFinite(price)) return `£${price.toFixed(2)}`;
    if (typeof price === 'string' && price.trim()) return escapeHtml(price.trim());
    return '';
  }

  function productCard(product, collection = '') {
    const id = encodeURIComponent(product.id);
    const colors = (Array.isArray(product.colors) ? product.colors : [])
      .map(color => `<option value="${escapeHtml(color)}">${escapeHtml(color)}</option>`).join('');
    const sizes = (Array.isArray(product.sizes) ? product.sizes : [])
      .map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('');
    const style = collection ? styleFor(product, collection) : '';
    const eyebrow = product.order
      ? `${product.order} · ${style || product.cat || 'Warda Collection'}`
      : (style || product.cat || 'Warda Collection');
    const price = formatPrice(product.price);

    return `<article class="store-card" data-product-card data-style="${escapeHtml(style)}">
      <a class="store-card-image" href="/product.html?id=${id}" aria-label="View ${escapeHtml(product.name)}"><img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy"></a>
      <div class="store-card-copy">
        <p>${escapeHtml(eyebrow)}</p>
        <h3><a href="/product.html?id=${id}">${escapeHtml(product.name)}</a></h3>
        ${price ? `<p class="store-card-price">${price}</p>` : ''}
        <p>${escapeHtml(product.desc || '')}</p>
        <label>Colour<select data-color="${escapeHtml(product.id)}" aria-label="Colour for ${escapeHtml(product.name)}">${colors || '<option value="Not specified">Not specified</option>'}</select></label>
        <label>Size<select data-size="${escapeHtml(product.id)}" aria-label="Size for ${escapeHtml(product.name)}">${sizes || '<option value="Not specified">Not specified</option>'}</select></label>
        <div class="store-card-actions"><button type="button" class="store-add" data-store-add="${escapeHtml(product.id)}">Add to bag</button><a href="/product.html?id=${id}">View design details</a></div>
        <span class="store-status" role="status" aria-live="polite"></span>
      </div>
    </article>`;
  }

  function wireCardImages(container) {
    container.querySelectorAll('.store-card-image img').forEach(image => {
      image.addEventListener('error', () => {
        const card = image.closest('.store-card');
        card?.remove();
      }, { once: true });
    });
  }

  function wireAddToBag(container, products) {
    container.querySelectorAll('[data-store-add]').forEach(button => {
      button.addEventListener('click', () => {
        const product = products.find(item => item.id === button.dataset.storeAdd);
        if (!product) return;
        const card = button.closest('.store-card');
        const color = card?.querySelector(`[data-color="${CSS.escape(product.id)}"]`)?.value;
        const size = card?.querySelector(`[data-size="${CSS.escape(product.id)}"]`)?.value;
        const status = card?.querySelector('.store-status');
        if (!color || !size) {
          if (status) status.textContent = 'Please choose a colour and size first.';
          return;
        }
        const bag = readBag();
        const variantId = `${product.id}|${color}|${size}`;
        const existing = bag.find(item => item.variantId === variantId);
        if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
        else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.img, qty: 1 });
        try {
          localStorage.setItem('wardsBag', JSON.stringify(bag));
          if (status) status.textContent = `${product.name} (${color}, size ${size}) added to your bag.`;
          const count = document.querySelector('#bagCount,.bag-count');
          if (count) count.textContent = bag.reduce((sum, item) => sum + (Number(item.qty) || 1), 0);
          sessionStorage.setItem('openWardsBag', 'yes');
          window.setTimeout(() => window.location.reload(), 350);
        } catch {
          alert('Your browser could not save the bag. Please check your storage settings and try again.');
        }
      });
    });
  }

  function renderCatalog(products) {
    const container = document.getElementById('homeCatalog');
    if (!container) return;
    const wideTops = sortByOrder(products.filter(product => product.cat === 'Wide Tops'));
    if (!wideTops.length) {
      container.innerHTML = '<p>No Wide Tops are available right now. Please check back soon.</p>';
      return;
    }
    container.innerHTML = wideTops.map(product => productCard(product)).join('');
    wireCardImages(container);
    wireAddToBag(container, wideTops);
  }

  function renderCollection(products) {
    const section = document.querySelector('[data-collection-page]');
    if (!section) return;
    const collection = section.dataset.collectionPage;
    const container = section.querySelector('[data-collection-products]');
    const filters = section.querySelector('[data-collection-filters]');
    const count = section.querySelector('[data-results-count]');
    if (!container) return;

    const items = productsForCollection(products, collection);
    if (!items.length) {
      container.innerHTML = '<p class="collection-empty">No products are currently listed in this collection. Please check back soon.</p>';
      if (filters) filters.hidden = true;
      if (count) count.textContent = '0 designs';
      return;
    }

    const possibleStyles = collection === 'wide-tops'
      ? Object.keys(wideTopStyles)
      : collection === 'longer-styles'
        ? Object.keys(longerStylesMap)
        : Object.keys(timelessStyles);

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
      container.innerHTML = visible.length
        ? visible.map(product => productCard(product, collection)).join('')
        : '<p class="collection-empty">No products match this style yet.</p>';
      if (count) count.textContent = `${visible.length} ${visible.length === 1 ? 'design' : 'designs'}`;
      wireCardImages(container);
      wireAddToBag(container, visible);
    }

    draw();
  }

  function buildProductSitemap(products) {
    const list = document.querySelector('[data-product-sitemap]');
    if (list) {
      list.innerHTML = products.map(product => `<li><a href="/product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a> — ${escapeHtml(product.cat || 'Collection')}</li>`).join('');
    }
  }

  function showLoadError(error) {
    const message = '<p class="collection-empty">We could not load the products right now. Please refresh the page shortly.</p>';
    const catalog = document.getElementById('homeCatalog');
    if (catalog) catalog.innerHTML = message;
    const collection = document.querySelector('[data-collection-products]');
    if (collection) collection.innerHTML = message;
    console.error('Warda product loading error:', error);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const footer = document.querySelector('[data-site-footer]');
    if (footer && !footer.querySelector('a[href="/sitemap.html"]')) {
      const link = document.createElement('a');
      link.href = '/sitemap.html';
      link.textContent = 'Sitemap';
      footer.appendChild(link);
    }
    try {
      const products = await getProducts();
      renderCatalog(products);
      renderCollection(products);
      buildProductSitemap(products);
    } catch (error) {
      showLoadError(error);
    }
    try {
      if (sessionStorage.getItem('openWardsBag') === 'yes') {
        sessionStorage.removeItem('openWardsBag');
        document.querySelector('[data-bag-open]')?.click();
      }
    } catch {
      /* Storage may be disabled; product browsing still works. */
    }
  });
})();
