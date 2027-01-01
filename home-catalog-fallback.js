/* Retry the homepage catalogue if the primary storefront loader fails or is stale. */
(() => {
  'use strict';
  const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const money = price => `£${Number(price || 0).toFixed(2)}`;
  const imagePath = value => new URL(String(value || ''), document.baseURI).href;

  function renderCollectionGroups() {
    const hero = document.querySelector('.home-page .home-hero');
    if (!hero || document.getElementById('homeCollectionGroups')) return;

    const stylesheet = document.createElement('link');
    stylesheet.rel = 'stylesheet';
    stylesheet.href = new URL('home-collection-groups.css?v=3', document.baseURI).href;
    document.head.appendChild(stylesheet);

    const section = document.createElement('section');
    section.className = 'home-collection-groups';
    section.id = 'homeCollectionGroups';
    section.setAttribute('aria-labelledby', 'homeCollectionGroupsTitle');
    section.innerHTML = `
      <header class="home-collection-groups-heading">
        <p class="eyebrow">Explore by collection</p>
        <h2 id="homeCollectionGroupsTitle">Collection Groups</h2>
      </header>
      <div class="home-collection-groups-grid">
        <a class="home-collection-group home-collection-group--long" href="longer-styles.html">
          <img src="${imagePath('abaya-01-sand.jpg')}" alt="Long, graceful modest silhouettes" loading="lazy">
          <span class="home-collection-group-shade" aria-hidden="true"></span>
          <span class="home-collection-group-copy"><span class="home-collection-group-number">01</span><strong>Long Abaya Collection</strong><span class="home-collection-group-cta">Explore collection <span aria-hidden="true">↗</span></span></span>
        </a>
        <a class="home-collection-group home-collection-group--timeless" href="timeless.html">
          <img src="${imagePath('timeless-03-cream.jpg')}" alt="A considered palette of timeless wardrobe colours" loading="lazy">
          <span class="home-collection-group-shade" aria-hidden="true"></span>
          <span class="home-collection-group-copy"><span class="home-collection-group-number">02</span><strong>Timeless Collection</strong><span class="home-collection-group-cta">Explore collection <span aria-hidden="true">↗</span></span></span>
        </a>
        <a class="home-collection-group home-collection-group--wide" href="wide-tops.html">
          <img src="${imagePath('sage-breeze.jpg')}" alt="Printed wide-top designs" loading="lazy">
          <span class="home-collection-group-shade" aria-hidden="true"></span>
          <span class="home-collection-group-copy"><span class="home-collection-group-number">03</span><strong>Wide Tops Collection</strong><span class="home-collection-group-cta">Explore collection <span aria-hidden="true">↗</span></span></span>
        </a>
      </div>`;
    hero.insertAdjacentElement('afterend', section);
  }

  function renderFallback(container, products) {
    const tops = products.filter(product => product && product.cat === 'Wide Tops');
    if (!tops.length) {
      container.innerHTML = '<p class="collection-empty">No Wide Tops are available right now. Please check back soon.</p>';
      return;
    }
    container.innerHTML = tops.map(product => {
      const id = escapeHtml(product.id);
      const name = escapeHtml(product.name);
      return `<article class="store-card" data-product-card data-fallback-product="${id}">
        <a class="store-card-image" href="product.html?id=${encodeURIComponent(product.id)}" aria-label="View ${name}"><img src="${escapeHtml(imagePath(product.img))}" alt="${name}" loading="lazy"></a>
        <div class="store-card-copy">
          <p>${escapeHtml(product.cat)}</p>
          <h3><a href="product.html?id=${encodeURIComponent(product.id)}">${name}</a></h3>
          <p class="store-card-price" data-card-price="${id}">${money(product.price)}</p>
          <p>${escapeHtml(product.desc || '')}</p>
          <span class="home-card-hint">Select to view colours and sizes</span>
        </div>
      </article>`;
    }).join('');
    container.dispatchEvent(new CustomEvent('wards:catalogfallback', { bubbles:true }));
  }

  document.addEventListener('DOMContentLoaded', () => {
    renderCollectionGroups();
    const container = document.getElementById('homeCatalog');
    if (!container) return;
    window.setTimeout(async () => {
      if (!/Loading Wide Tops/i.test(container.textContent)) return;
      const source = new URL('products.json', document.baseURI);
      let lastError;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        try {
          const response = await fetch(source.href, { cache:'no-store' });
          if (!response.ok) throw new Error(`Product list returned ${response.status}`);
          const products = await response.json();
          if (!Array.isArray(products)) throw new Error('Product list has an invalid format');
          renderFallback(container, products);
          return;
        } catch (error) {
          lastError = error;
          await new Promise(resolve => window.setTimeout(resolve, 500 * (attempt + 1)));
        }
      }
      container.innerHTML = '<p class="collection-empty" role="status">We could not load Wide Tops just now. Refresh the page to try again.</p>';
      console.error('Could not load homepage Wide Tops:', lastError);
    }, 1800);
  });
})();
