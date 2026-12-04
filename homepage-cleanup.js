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
