(() => {
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const readBag = () => { try { const parsed = JSON.parse(localStorage.getItem('wardsBag') || '[]'); return Array.isArray(parsed) ? parsed : []; } catch { return []; } };

  async function getProducts() {
    const response = await fetch('/products.json', { cache: 'no-store' });
    if (!response.ok) throw new Error('Could not load products');
    const data = await response.json();
    return Array.isArray(data) ? data : [];
  }

  function renderCatalog(products) {
    const container = document.getElementById('homeCatalog');
    if (!container) return;
    if (!products.length) { container.innerHTML = '<p>No designs are available right now. Please check back soon.</p>'; return; }
    container.innerHTML = products.map(product => {
      const id = encodeURIComponent(product.id);
      const colors = (product.colors || []).map(color => `<option value="${escapeHtml(color)}">${escapeHtml(color)}</option>`).join('');
      const sizes = (product.sizes || []).map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('');
      return `<article class="store-card">
        <a class="store-card-image" href="/product.html?id=${id}" aria-label="View ${escapeHtml(product.name)}"><img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy"></a>
        <div class="store-card-copy">
          <p>${escapeHtml(product.cat || 'Warda Collection')}</p>
          <h3><a href="/product.html?id=${id}">${escapeHtml(product.name)}</a></h3>
          <p>${escapeHtml(product.desc || '')}</p>
          <label>Colour<select data-color="${escapeHtml(product.id)}">${colors || '<option value="Not specified">Not specified</option>'}</select></label>
          <label>Size<select data-size="${escapeHtml(product.id)}">${sizes || '<option value="Not specified">Not specified</option>'}</select></label>
          <div class="store-card-actions">
            <button type="button" class="store-add" data-store-add="${escapeHtml(product.id)}">Add to bag</button>
            <a href="/product.html?id=${id}">View design details</a>
          </div>
          <span class="store-status" role="status" aria-live="polite"></span>
        </div>
      </article>`;
    }).join('');

    container.querySelectorAll('[data-store-add]').forEach(button => {
      button.addEventListener('click', () => {
        const product = products.find(item => item.id === button.dataset.storeAdd);
        if (!product) return;
        const color = container.querySelector(`[data-color="${CSS.escape(product.id)}"]`)?.value || 'Not specified';
        const size = container.querySelector(`[data-size="${CSS.escape(product.id)}"]`)?.value || 'Not specified';
        const bag = readBag();
        const variantId = `${product.id}|${color}|${size}`;
        const existing = bag.find(item => item.variantId === variantId);
        if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
        else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: product.img, qty: 1 });
        try {
          localStorage.setItem('wardsBag', JSON.stringify(bag));
          const status = button.closest('.store-card').querySelector('.store-status');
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

  function buildProductSitemap(products) {
    const list = document.querySelector('[data-product-sitemap]');
    if (!list) return;
    list.innerHTML = products.map(product => `<li><a href="/product.html?id=${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a> — ${escapeHtml(product.cat || 'Collection')}</li>`).join('');
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const sitemapLink = document.querySelector('[data-site-footer]');
    if (sitemapLink && !sitemapLink.querySelector('a[href="/sitemap.html"]')) {
      const link = document.createElement('a'); link.href = '/sitemap.html'; link.textContent = 'Sitemap'; sitemapLink.appendChild(link);
    }
    try {
      const products = await getProducts();
      renderCatalog(products);
      buildProductSitemap(products);
    } catch (error) {
      const container = document.getElementById('homeCatalog');
      if (container) container.innerHTML = '<p>We could not load the designs. Please refresh the page shortly.</p>';
      console.error(error);
    }
    if (sessionStorage.getItem('openWardsBag') === 'yes') {
      sessionStorage.removeItem('openWardsBag');
      document.querySelector('[data-bag-open]')?.click();
    }
  });
})();
