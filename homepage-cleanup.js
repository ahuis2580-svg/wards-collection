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
// Clean mobile Menu button & slide-out drawer (hidden at bottom, opens on tap)
(function () {
  function initCleanMenu() {
    // Remove any duplicate drawer elements from earlier pastes
    document.querySelectorAll('#wards-mobile-drawer').forEach((el) => el.remove());

    const style = document.createElement('style');
    style.textContent = `
      #wards-mobile-drawer {
        position: fixed !important;
        top: 0 !important;
        left: 0 !important;
        right: 0 !important;
        bottom: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        z-index: 99999 !important;
        background: rgba(0, 0, 0, 0.5) !important;
        display: none !important;
      }
      #wards-mobile-drawer.is-open {
        display: flex !important;
      }
      #wards-mobile-drawer .drawer-panel {
        width: 280px !important;
        max-width: 82vw !important;
        height: 100% !important;
        background: #FAF6F0 !important;
        color: #1C1C1C !important;
        padding: 24px 20px !important;
        display: flex !important;
        flex-direction: column !important;
        gap: 14px !important;
        box-shadow: 4px 0 24px rgba(0, 0, 0, 0.25) !important;
        overflow-y: auto !important;
      }
      #wards-mobile-drawer a {
        color: #1C1C1C !important;
        text-decoration: none !important;
        font-size: 15px !important;
        letter-spacing: 0.06em !important;
        text-transform: uppercase !important;
        padding: 10px 0 !important;
        border-bottom: 1px solid rgba(0, 0, 0, 0.08) !important;
        display: block !important;
      }
      [data-site-header] button,
      header button,
      .menu-toggle {
        position: relative !important;
        z-index: 99998 !important;
        pointer-events: auto !important;
        cursor: pointer !important;
      }
    `;
    document.head.appendChild(style);

    const drawer = document.createElement('div');
    drawer.id = 'wards-mobile-drawer';
    drawer.innerHTML = `
      <div class="drawer-panel" role="dialog" aria-label="Menu">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid rgba(0,0,0,0.12);padding-bottom:12px;">
          <strong style="letter-spacing:0.12em;text-transform:uppercase;font-size:14px;">Warda Collection</strong>
          <button type="button" id="wards-drawer-close" aria-label="Close menu" style="background:none;border:none;font-size:22px;cursor:pointer;color:#1C1C1C;padding:4px 8px;">✕</button>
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

    // Capture taps on the top-left Menu button before any other script
    document.addEventListener('click', function (e) {
      const target = e.target.closest('button, a, [role="button"], span, div');
      if (!target || target.closest('#wards-mobile-drawer')) return;
      const text = (target.textContent || '').trim().toLowerCase();
      const aria = (target.getAttribute('aria-label') || '').trim().toLowerCase();
      if (text === 'menu' || aria === 'menu' || aria === 'open menu' || text === '☰') {
        e.preventDefault();
        e.stopPropagation();
        e.stopImmediatePropagation();
        drawer.classList.toggle('is-open');
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCleanMenu);
  } else {
    initCleanMenu();
  }
})();
