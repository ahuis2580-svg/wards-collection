/* Rebuild the homepage's single top-level header after the legacy app shell initializes. */
(() => {
  'use strict';

  document.addEventListener('DOMContentLoaded', () => {
    const header = document.querySelector('.home-page > header[data-site-header]');
    if (!header) return;

    // Keep the homepage shell to one top-level header even if legacy markup is present.
    document.querySelectorAll('.home-page > header').forEach(candidate => {
      if (candidate !== header) candidate.remove();
    });

    header.className = 'site-header home-clean-header';
    header.replaceChildren();
    header.innerHTML = `
      <button class="home-clean-menu" type="button" aria-label="Toggle navigation" aria-expanded="false">Menu</button>
      <a class="home-clean-brand" href="/" aria-label="Warda Collection home"><span class="home-clean-brand-mark">W</span><span class="home-clean-brand-name">WARDS<small>COLLECTION</small></span></a>
      <nav class="home-clean-nav" aria-label="Main navigation">
        <a href="/">Home</a><a href="/collections.html">Collections</a><a href="/new-arrivals.html">New In</a><a href="/about.html">About Us</a><a href="/lookbook.html">Lookbook</a><a href="/contact.html">Contact</a>
      </nav>
      <div class="home-clean-actions">
        <a href="/shop.html" aria-label="Search">⌕</a><a href="/contact.html" aria-label="Account">♙</a>
        <label class="visually-hidden" for="homeCurrency">Currency</label><select id="homeCurrency" data-currency-select aria-label="Currency"><option value="GBP">Currency GBP £</option><option value="USD">Currency USD $</option><option value="EUR">Currency EUR €</option><option value="AED">Currency AED د.إ</option><option value="SAR">Currency SAR ﷼</option><option value="CAD">Currency CAD C$</option><option value="AUD">Currency AUD A$</option></select>
        <button class="home-clean-bag" type="button" data-bag-open>Bag <span class="bag-count" id="bagCount">0</span></button>
      </div>`;

    try {
      const stored = localStorage.getItem('wardsCurrency');
      if (stored && header.querySelector(`#homeCurrency option[value="${CSS.escape(stored)}"]`)) {
        header.querySelector('#homeCurrency').value = stored;
      }
    } catch { /* Currency preference is optional. */ }

    header.querySelector('[data-currency-select]').addEventListener('change', event => {
      window.WardaCommerce?.setCurrency(event.target.value);
    });
    header.querySelector('.home-clean-menu').addEventListener('click', event => {
      const open = header.classList.toggle('home-nav-open');
      event.currentTarget.setAttribute('aria-expanded', String(open));
    });
  });
})();
// Make every product card clickable anywhere on the card
document.addEventListener('click', (e) => {
  if (e.target.closest('select, button, input')) return;
  const card = e.target.closest('.store-card, [data-product-card]');
  if (!card) return;
  const link = card.querySelector('a[href*="product.html"]');
  if (link) {
    window.location.href = link.href;
  }
});
// Fix mobile Menu button on homepage ONLY
(function () {
  function initMenuDrawer() {
    if (!document.getElementById('wards-mobile-drawer')) {
      const style = document.createElement('style');
      style.textContent = `
        [data-site-header] button, .menu-toggle, [aria-label*="Menu" i] {
          position: relative !important;
          z-index: 10000 !important;
          pointer-events: auto !important;
          cursor: pointer !important;
        }
        #wards-mobile-drawer {
          position: fixed;
          inset: 0;
          z-index: 10001;
          display: none;
          background: rgba(0, 0, 0, 0.45);
        }
        #wards-mobile-drawer.is-open { display: flex; }
        #wards-mobile-drawer .drawer-panel {
          width: 280px;
          max-width: 82vw;
          height: 100%;
          background: #FAF6F0;
          color: #1C1C1C;
          padding: 24px 20px;
          display: flex;
          flex-direction: column;
          gap: 16px;
          box-shadow: 4px 0 24px rgba(0, 0, 0, 0.18);
        }
        #wards-mobile-drawer a {
          color: #1C1C1C;
          text-decoration: none;
          font-size: 15px;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          padding: 10px 0;
          border-bottom: 1px solid rgba(0, 0, 0, 0.08);
        }
      `;
      document.head.appendChild(style);

      const drawer = document.createElement('div');
      drawer.id = 'wards-mobile-drawer';
      drawer.innerHTML = `
        <div class="drawer-panel" role="dialog" aria-label="Menu">
          <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(0,0,0,0.12);padding-bottom:12px;">
            <strong style="letter-spacing:0.12em;text-transform:uppercase;font-size:14px;">Warda Collection</strong>
            <button type="button" id="wards-drawer-close" aria-label="Close menu" style="background:none;border:none;font-size:22px;cursor:pointer;color:#1C1C1C;">✕</button>
          </div>
          <nav style="display:flex;flex-direction:column;">
            <a href="index.html">Home</a>
            <a href="collections.html">Collections</a>
            <a href="longer-styles.html">Long Abaya Collection</a>
            <a href="timeless.html">Timeless Collection</a>
            <a href="wide-tops.html">Wide Tops</a>
            <a href="index.html#checkout-info">About &amp; Contact</a>
          </nav>
        </div>
      `;
      document.body.appendChild(drawer);

      drawer.addEventListener('click', function (e) {
        if (e.target === drawer || e.target.id === 'wards-drawer-close') {
          drawer.classList.remove('is-open');
        }
      });
    }

    document.addEventListener('click', function (e) {
      const btn = e.target.closest('button, a, [role="button"]');
      if (!btn || btn.closest('#wards-mobile-drawer')) return;
      const label = (btn.textContent || btn.getAttribute('aria-label') || '').trim().toLowerCase();
      if (label === 'menu' || label === 'open menu' || label === '☰') {
        e.preventDefault();
        e.stopImmediatePropagation();
        document.getElementById('wards-mobile-drawer').classList.toggle('is-open');
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMenuDrawer);
  } else {
    initMenuDrawer();
  }
})();
