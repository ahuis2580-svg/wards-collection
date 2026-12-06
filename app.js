// 1. Slide-Out Cream Menu Drawer (Matches Preview Style)
document.addEventListener('DOMContentLoaded', () => {
  if (!document.getElementById('wards-drawer-styles')) {
    const style = document.createElement('style');
    style.id = 'wards-drawer-styles';
    style.textContent = `
      [data-mobile-nav] { display: none !important; }
      #wards-mobile-drawer {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: none;
        background: rgba(24, 22, 19, 0.45);
      }
      #wards-mobile-drawer.is-open { display: flex; }
      #wards-mobile-drawer .drawer-panel {
        width: 320px;
        max-width: 85vw;
        height: 100%;
        background: #f6f2eb;
        color: #282620;
        padding: 24px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        overflow-y: auto;
        box-shadow: 0 20px 40px rgba(0, 0, 0, 0.2);
        font-family: Arial, Helvetica, sans-serif;
      }
      #wards-mobile-drawer .drawer-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding-bottom: 16px;
        border-bottom: 1px solid #ded5c9;
      }
      #wards-mobile-drawer .drawer-brand {
        font-family: Georgia, "Times New Roman", serif;
        font-size: 18px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        color: #282620;
        line-height: 1.25;
      }
      #wards-drawer-close {
        background: none;
        border: none;
        font-size: 20px;
        cursor: pointer;
        color: #282620;
        padding: 4px 8px;
      }
      #mobile-drawer-nav {
        display: flex;
        flex-direction: column;
        margin-top: 16px;
      }
      #mobile-drawer-nav > a,
      #mobile-drawer-nav .drawer-group-title {
        display: block;
        padding: 11px 0;
        font-size: 12px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        text-decoration: none;
        color: #282620;
        border-bottom: 1px solid rgba(222, 213, 201, 0.65);
      }
      #mobile-drawer-nav .drawer-group {
        padding: 11px 0;
        border-bottom: 1px solid rgba(222, 213, 201, 0.65);
      }
      #mobile-drawer-nav .drawer-group-title {
        padding: 0 0 8px;
        border-bottom: none;
      }
      #mobile-drawer-nav .drawer-sub {
        padding-left: 12px;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      #mobile-drawer-nav .drawer-sub a {
        font-size: 12px;
        color: #71675d;
        text-decoration: none;
        padding: 4px 0;
      }
      #mobile-drawer-nav .drawer-sub a:hover,
      #mobile-drawer-nav > a:hover {
        color: #1f1b18;
      }
      #wards-mobile-drawer .drawer-search-btn {
        display: block;
        width: 100%;
        margin-top: 24px;
        padding: 11px 12px;
        border: 1px solid #bdb4a6;
        text-align: center;
        font-size: 11px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        text-decoration: none;
        color: #282620;
        box-sizing: border-box;
      }
    `;
    document.head.appendChild(style);
  }

  let drawer = document.getElementById('wards-mobile-drawer');
  if (!drawer) {
    drawer = document.createElement('div');
    drawer.id = 'wards-mobile-drawer';
    document.body.appendChild(drawer);
  }

  drawer.innerHTML = `
    <div class="drawer-panel" role="dialog" aria-label="Site Navigation">
      <div>
        <div class="drawer-head">
          <span class="drawer-brand">Wards<br>Collection</span>
          <button type="button" id="wards-drawer-close" aria-label="Close menu">✕</button>
        </div>
        <nav id="mobile-drawer-nav">
          <a href="index.html">Home</a>
          <div class="drawer-group">
            <div class="drawer-group-title">Collections</div>
            <div class="drawer-sub">
              <a href="collections.html">All Collections</a>
              <a href="index.html#collections">Our Collections (01–05)</a>
              <a href="longer-styles.html">01. Long Abaya Collection</a>
              <a href="timeless.html">02. Timeless Collection</a>
              <a href="wide-tops.html">Wide Tops Collection</a>
            </div>
          </div>
          <a href="new-arrivals.html">New In</a>
          <a href="about.html">About Us</a>
          <a href="lookbook.html">Lookbook</a>
          <a href="journal.html">Journal</a>
          <a href="contact.html">Contact</a>
          <a href="delivery-returns.html">Delivery &amp; Returns</a>
          <a href="sitemap.html">Sitemap</a>
        </nav>
      </div>
      <div style="padding-top:20px;border-top:1px solid #ded5c9;margin-top:20px;">
        <a class="drawer-search-btn" href="shop.html">Search Catalog</a>
      </div>
    </div>
  `;

  drawer.addEventListener('click', (e) => {
    if (e.target === drawer || e.target.id === 'wards-drawer-close') {
      drawer.classList.remove('is-open');
    }
  });

  document.addEventListener('click', (e) => {
    const menuBtn = e.target.closest('button, a, [role="button"], [data-menu], .home-clean-menu');
    if (!menuBtn) return;
    const label = (menuBtn.textContent || menuBtn.getAttribute('aria-label') || '').trim().toLowerCase();
    if (
      menuBtn.matches('[data-menu], .home-clean-menu') ||
      label === 'menu' ||
      label === 'open menu' ||
      label === 'toggle navigation' ||
      label === '☰'
    ) {
      e.preventDefault();
      e.stopPropagation();
      drawer.classList.toggle('is-open');
    }
  });

  // 2. Replace embedded full-page website screenshots in Collection Groups with clean editorial photos
  document.querySelectorAll('a[href*="longer-styles.html"] img').forEach(img => {
    img.src = 'signature-dress.jpg';
  });
  document.querySelectorAll('a[href*="timeless.html"] img').forEach(img => {
    img.src = 'mayfair-coord.jpg';
  });
});
