/* Product catalogue, collection pages, and homepage. Kept in a closure to avoid
   colliding with the global helpers declared by app.js. */
(() => {
  'use strict';

  const COLOR_HEX = {
    Aqua: '#7da8ae',
    Black: '#1b1b1b',
    'Black & Cream': '#1f1b18',
    'Black & Gold': '#161616',
    Blue: '#3b6487',
    Blush: '#dfb6bd',
    Burgundy: '#521c26',
    Camel: '#b49474',
    Champagne: '#e6d8c5',
    Charcoal: '#3f4246',
    Chocolate: '#4a3328',
    Cream: '#dccab4',
    'Dusty Blue': '#7490a7',
    'Dusky Mauve': '#7a6063',
    'Dusty Pink': '#c29596',
    Espresso: '#4b3a2e',
    Grey: '#9a9b99',
    Ivory: '#ede6db',
    Lavender: '#b3a3c2',
    'Light Grey': '#aeafad',
    Lilac: '#b99fc0',
    Mauve: '#8f606d',
    'Midnight Black': '#141414',
    'Midnight Navy': '#182538',
    Mocha: '#6c5344',
    Mustard: '#b97e24',
    Navy: '#192234',
    Oat: '#d8cfc2',
    Oatmeal: '#cfc4b4',
    Olive: '#525736',
    Plum: '#542334',
    Rose: '#c66a7b',
    Rosewood: '#9e6e6c',
    'Royal Taupe': '#8e7562',
    Sage: '#8fa08b',
    Sand: '#d8c9b5',
    'Slate Blue': '#60738a',
    Stone: '#d8ccbd',
    'Stone Grey': '#b4b4b0',
    Taupe: '#9a887b',
    Teal: '#164b52'
  };

  function ensureGalleryStyles() {
    if (document.getElementById('store-gallery-styles')) return;
    const style = document.createElement('style');
    style.id = 'store-gallery-styles';
    style.textContent = `
      .store-gallery-thumbs {
        display: flex;
        gap: 8px;
        padding: 10px 14px 4px;
        background: #FAF6F0;
        overflow-x: auto;
      }
      .store-thumb-btn {
        position: relative;
        flex: 0 0 52px;
        width: 52px;
        height: 66px;
        padding: 0;
        border: 1px solid #d5cab9;
        background: #efe9e0;
        cursor: pointer;
        overflow: hidden;
      }
      .store-thumb-btn.is-active {
        border: 2px solid #9a8156;
      }
      .store-thumb-btn img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        display: block;
      }
      .store-thumb-gif {
        position: absolute;
        right: 3px;
        bottom: 3px;
        background: rgba(31, 27, 24, 0.85);
        color: #f6f2eb;
        font-size: 9px;
        font-weight: 700;
        letter-spacing: 0.06em;
        padding: 2px 4px;
        line-height: 1;
      }
      [data-collection-page="new-arrivals"] .store-grid {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 420px), 1fr)) !important;
        gap: 28px !important;
      }
      main .collection-browser .store-card.has-editorial {
        display: flex !important;
        flex-direction: column !important;
      }
      main .collection-browser .store-card.has-editorial .store-card-image {
        padding: 0 !important;
        aspect-ratio: auto !important;
        min-height: 320px !important;
        height: 100% !important;
        display: block !important;
        background: #ede6db !important;
      }
      main .collection-browser .store-card.has-editorial .store-card-image img,
      main .collection-browser .store-card.has-editorial .store-card-image video {
        width: 100% !important;
        height: 100% !important;
        max-height: none !important;
        object-fit: cover !important;
        object-position: center top !important;
        display: block !important;
        transition: transform 0.28s ease;
      }
      main .collection-browser .store-card.has-editorial .store-card-image [hidden] {
        display: none !important;
      }
      .store-ed-board {
        background: #f5efe6;
        color: #282620;
        border-bottom: 1px solid #dfd5c7;
        font-family: Georgia, "Times New Roman", serif;
      }
      .store-ed-top {
        display: grid;
        grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
        border-bottom: 1px solid #dfd5c7;
        align-items: stretch;
      }
      .store-ed-hero {
        position: relative;
        display: block;
        border-right: 1px solid #dfd5c7;
        overflow: hidden;
        height: 100%;
        min-height: 320px;
        background: #ede6db;
      }
      .store-ed-right {
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        background: #f6f2eb;
      }
      .store-ed-brandcol {
        padding: 12px 10px;
        display: flex;
        flex-direction: column;
        align-items: center;
        text-align: center;
        gap: 7px;
        flex: 1;
        justify-content: center;
      }
      .store-ed-w {
        font-size: 20px;
        color: #9a8156;
        line-height: 1;
      }
      .store-ed-brandname {
        font-size: 7.5px;
        letter-spacing: 0.16em;
        text-transform: uppercase;
        font-family: Arial, sans-serif;
        color: #282620;
      }
      .store-ed-title {
        font-size: 13px;
        line-height: 1.2;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        margin: 2px 0;
        font-weight: 400;
      }
      .store-ed-divider {
        width: 72%;
        height: 1px;
        background: #cbb894;
        margin: 2px auto;
      }
      .store-ed-sub {
        font-family: Arial, sans-serif;
        font-size: 7px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        color: #71675d;
      }
      .store-ed-copy {
        font-family: Arial, sans-serif;
        font-size: 9px;
        line-height: 1.4;
        color: #4b453d;
        margin: 0;
      }
      .store-ed-points {
        width: 100%;
        text-align: left;
        font-family: Arial, sans-serif;
        font-size: 8px;
        line-height: 1.35;
        color: #4b453d;
        display: grid;
        gap: 4px;
        border-top: 1px solid #e5ddd1;
        padding-top: 6px;
      }
      .store-ed-uk {
        width: 100%;
        background: #282620;
        color: #f6f2eb;
        font-family: Arial, sans-serif;
        font-size: 7.5px;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        padding: 5px 4px;
        box-sizing: border-box;
      }
      .store-ed-views {
        display: grid;
        grid-template-columns: 1fr 1fr;
        border-top: 1px solid #dfd5c7;
      }
      .store-ed-viewbtn {
        position: relative;
        padding: 0;
        border: 0;
        border-right: 1px solid #dfd5c7;
        background: #ede6db;
        cursor: pointer;
        overflow: hidden;
        display: flex;
        flex-direction: column;
      }
      .store-ed-viewbtn:last-child { border-right: 0; }
      .store-ed-viewbtn.is-active {
        outline: 2px solid #9a8156;
        outline-offset: -2px;
      }
      .store-ed-viewcap {
        background: #f5efe6;
        color: #282620;
        font-family: Arial, sans-serif;
        font-size: 7px;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        padding: 3px 2px;
        text-align: center;
        border-bottom: 1px solid #e5ddd1;
      }
      .store-ed-viewwrap {
        width: 100%;
        aspect-ratio: 3 / 4;
        overflow: hidden;
        position: relative;
        background: #ede6db;
        display: block;
      }
      .store-ed-viewwrap img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center top;
        display: block;
      }
      .store-ed-bottom {
        display: grid;
        grid-template-columns: minmax(0, 1.05fr) minmax(0, 1.15fr);
        background: #f6f2eb;
      }
      .store-ed-colbox {
        padding: 8px;
        border-right: 1px solid #dfd5c7;
        display: flex;
        flex-direction: column;
        justify-content: center;
      }
      .store-ed-boxhead {
        font-family: Arial, sans-serif;
        font-size: 8px;
        letter-spacing: 0.12em;
        text-transform: uppercase;
        text-align: center;
        color: #282620;
        margin: 0 0 6px;
        font-weight: 700;
      }
      .store-ed-colgrid {
        display: flex;
        justify-content: center;
        gap: 5px;
      }
      .store-ed-colbtn {
        flex: 1 1 0;
        max-width: 78px;
        padding: 0;
        border: 1px solid #dfd5c7;
        background: #fff;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .store-ed-colbtn.is-active {
        border: 2px solid #9a8156;
      }
      .store-ed-colimg {
        width: 100%;
        aspect-ratio: 2 / 3;
        overflow: hidden;
        position: relative;
        background: #ede6db;
        display: block;
      }
      .store-ed-colimg img {
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center top;
        display: block;
      }
      .store-ed-colbtn span.store-ed-colcap,
      .store-ed-anglebtn span.store-ed-colcap {
        font-family: Arial, sans-serif;
        font-size: 7px;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: #282620;
        padding: 3px 2px;
        text-align: center;
        background: #f5efe6;
      }
      .store-ed-anglebtn {
        flex: 1 1 0;
        max-width: 78px;
        padding: 0;
        border: 1px solid #dfd5c7;
        background: #fff;
        cursor: pointer;
        display: flex;
        flex-direction: column;
        overflow: hidden;
      }
      .store-ed-anglebtn.is-active {
        border: 2px solid #9a8156;
      }
      .store-ed-nowrap {
        white-space: nowrap;
      }
      .store-ed-infobox {
        padding: 8px;
        font-family: Arial, sans-serif;
      }
      .store-ed-infolist {
        margin: 0 0 6px;
        padding-left: 12px;
        font-size: 8px;
        line-height: 1.35;
        color: #4b453d;
      }
      .store-ed-sizehead {
        font-size: 7.5px;
        letter-spacing: 0.1em;
        text-transform: uppercase;
        text-align: center;
        color: #282620;
        margin: 4px 0 3px;
        font-weight: 700;
      }
      .store-ed-sizetable {
        width: 100%;
        border-collapse: collapse;
        font-size: 7.5px;
        text-align: center;
        color: #282620;
      }
      .store-ed-sizetable th,
      .store-ed-sizetable td {
        border-bottom: 1px solid #e2d9cb;
        padding: 2px 1px;
      }
      .store-ed-sizetable th {
        font-weight: 700;
        color: #5b5349;
      }
    `;
    document.head.appendChild(style);
  }

  const colorHexFor = name => COLOR_HEX[name] || '#c8beb0';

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
    Abayas: ['LA-03', 'LA-04', 'LA-06'],
    'Long Coats': ['LA-02']
  };

  const timelessStyles = {
    'Co-Ord Sets': ['TC-01', 'TC-03', 'TC-05'],
    'Abayas & Dresses': ['TC-02', 'TC-06'],
    Outerwear: ['TC-04']
  };

  const newArrivalsStyles = {
    'Ivory Empress': ['NA-01'],
    'Royal Taupe': ['NA-02'],
    'Chelsea Luxe': ['NA-03'],
    'Signature Grace': ['NA-04'],
    '2-Piece Sets': ['NA-05'],
    'Midnight Royale': ['NA-06']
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
    if (collection === 'new-arrivals') {
      return Object.entries(newArrivalsStyles).find(([, ids]) => ids.includes(product.id))?.[0] || '';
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
    if (collection === 'new-arrivals') {
      return sortByOrder(products.filter(product => product.cat === 'New Arrivals'));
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
    const colorList = Array.isArray(product.colors) && product.colors.length
      ? product.colors
      : ['Not specified'];
    const firstColor = colorList[0];
    const firstHex = colorHexFor(firstColor);
    const colorImagesJson = escapeHtml(JSON.stringify(product.colorImages || {}));
    const colors = colorList
      .map(color => `<option value="${escapeHtml(color)}">${escapeHtml(color)}</option>`).join('');
    const swatches = colorList
      .map((color, index) => `<button type="button" class="store-swatch-btn" data-swatch="${escapeHtml(color)}" aria-label="Select ${escapeHtml(color)} shade" aria-pressed="${index === 0 ? 'true' : 'false'}" style="background:${colorHexFor(color)}"></button>`).join('');
    const sizes = (Array.isArray(product.sizes) ? product.sizes : [])
      .map(size => `<option value="${escapeHtml(size)}">${escapeHtml(size)}</option>`).join('');
    const style = collection ? styleFor(product, collection) : '';
    const eyebrow = product.order
      ? `${product.order} · ${style || product.cat || 'Warda Collection'}`
      : (style || product.cat || 'Warda Collection');
    const price = formatPrice(product.price);
    const galleryList = Array.isArray(product.gallery) && product.gallery.length
      ? product.gallery
      : Array.from(new Set([product.img, ...Object.values(product.colorImages || {})].filter(Boolean)));
    const galleryHtml = galleryList.length > 1
      ? `<div class="store-gallery-thumbs" role="group" aria-label="Image group for ${escapeHtml(product.name)}">${galleryList.map((src, idx) => {
          const isGif = /\.gif$/i.test(src);
          return `<button type="button" class="store-thumb-btn${idx === 0 ? ' is-active' : ''}" data-thumb-src="${escapeHtml(src)}" aria-label="View image ${idx + 1}${isGif ? ' (GIF)' : ''}"><img src="/${escapeHtml(src)}" alt="" loading="lazy">${isGif ? '<span class="store-thumb-gif">GIF</span>' : ''}</button>`;
        }).join('')}</div>`
      : '';
    const renderBoard = product.layout === 'editorial';
    const highlights = Array.isArray(product.highlights) && product.highlights.length
      ? product.highlights
      : ['Maxi modest length', 'Intricate gold-tone embroidery', 'Fluid luxury drape'];
    const viewsList = Array.isArray(product.views) ? product.views.slice(0, 2) : [];
    const extraViews = Array.isArray(product.extraViews) ? product.extraViews.slice(0, 2) : [];
    const mainIsGif = /\.gif$/i.test(product.img || '');
    const heroVideo = product.heroVideo || '';
    const boardTitleHtml = escapeHtml(product.name.replace(/^\d+\s*·\s*/, ''))
      .replace(/2-Piece/gi, '<span class="store-ed-nowrap">2&#8209;Piece</span>');
    const showAnglePair = colorList.length === 1 && extraViews.length > 0;
    const imgCropStyle = (item) => {
      if (!item) return '';
      const pos = item.pos ? `object-position:${escapeHtml(item.pos)};` : '';
      const scaleNum = Number(item.scale || 1);
      const scaleCss = scaleNum > 1
        ? `transform-origin:${escapeHtml(item.pos || 'center center')};transform:scale(${scaleNum});`
        : '';
      return pos || scaleCss ? ` style="${pos}${scaleCss}"` : '';
    };
    const heroMediaHtml = heroVideo
      ? `<video class="store-ed-video" autoplay loop muted playsinline poster="/${escapeHtml(product.img)}"><source src="/${escapeHtml(heroVideo)}" type="video/mp4"></video>
         <img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy" hidden>
         <span class="store-thumb-gif">RUNWAY</span>`
      : `<img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy">
         ${mainIsGif ? '<span class="store-thumb-gif">GIF</span>' : ''}`;
    const boardHtml = renderBoard
      ? `<div class="store-ed-board">
          <div class="store-ed-top">
            <a class="store-ed-hero store-card-image" href="/product.html?id=${id}" aria-label="View ${escapeHtml(product.name)}">
              ${heroMediaHtml}
            </a>
            <div class="store-ed-right">
              <div class="store-ed-brandcol">
                <div>
                  <div class="store-ed-w">W</div>
                  <div class="store-ed-brandname">Wards Collection</div>
                </div>
                <div>
                  <h4 class="store-ed-title">${boardTitleHtml}</h4>
                  <div class="store-ed-divider"></div>
                  <div class="store-ed-sub">${escapeHtml(product.subtitle || 'Elegance in every detail')}</div>
                </div>
                <p class="store-ed-copy">${escapeHtml(product.desc || '')}</p>
                <div class="store-ed-uk">Designed in the UK</div>
              </div>
              ${viewsList.length ? `<div class="store-ed-views">
                ${viewsList.map((v, idx) => {
                  const hasCrop = Number(v.scale || 1) > 1 || Boolean(v.pos);
                  const isInitiallyActive = idx === 0 && hasCrop && !viewsList.some(item => item.src !== viewsList[0].src);
                  return `
                  <button type="button" class="store-ed-viewbtn${isInitiallyActive ? ' is-active' : ''}" data-thumb-src="${escapeHtml(v.src)}"${v.pos ? ` data-view-pos="${escapeHtml(v.pos)}"` : ''}${v.scale ? ` data-view-scale="${escapeHtml(v.scale)}"` : ''} aria-label="View ${escapeHtml(v.label)}">
                    <span class="store-ed-viewcap">${escapeHtml(v.label)}</span>
                    <span class="store-ed-viewwrap">
                      <img src="/${escapeHtml(v.src)}" alt="" loading="lazy"${imgCropStyle(v)}>
                      ${v.gif ? '<span class="store-thumb-gif">GIF</span>' : ''}
                    </span>
                  </button>`;
                }).join('')}
              </div>` : ''}
            </div>
          </div>
          <div class="store-ed-bottom">
            <div class="store-ed-colbox">
              <div class="store-ed-boxhead">${showAnglePair ? 'Colour &amp; Views' : 'Colour Options'}</div>
              <div class="store-ed-colgrid">
                ${colorList.slice(0, 3).map((c, idx) => {
                  const cImg = (product.colorImages && product.colorImages[c]) || product.img;
                  return `<button type="button" class="store-ed-colbtn${idx === 0 ? ' is-active' : ''}" data-swatch="${escapeHtml(c)}" aria-label="Select ${escapeHtml(c)}">
                    <span class="store-ed-colimg"><img src="/${escapeHtml(cImg)}" alt="${escapeHtml(c)}" loading="lazy"></span>
                    <span class="store-ed-colcap">${escapeHtml(c)}</span>
                  </button>`;
                }).join('')}
                ${showAnglePair ? extraViews.map(ev => `
                  <button type="button" class="store-ed-anglebtn" data-thumb-src="${escapeHtml(ev.src)}"${ev.pos ? ` data-view-pos="${escapeHtml(ev.pos)}"` : ''}${ev.scale ? ` data-view-scale="${escapeHtml(ev.scale)}"` : ''} aria-label="View ${escapeHtml(ev.label)}">
                    <span class="store-ed-colimg"><img src="/${escapeHtml(ev.src)}" alt="${escapeHtml(ev.label)}" loading="lazy"${imgCropStyle(ev)}></span>
                    <span class="store-ed-colcap">${escapeHtml(ev.label)}</span>
                  </button>`).join('') : ''}
              </div>
            </div>
            <div class="store-ed-infobox">
              <div class="store-ed-boxhead">Product Information</div>
              <ul class="store-ed-infolist">
                ${highlights.slice(0, 3).map(h => `<li>${escapeHtml(h)}</li>`).join('')}
              </ul>
              <div class="store-ed-sizehead">Size Guide (CM)</div>
              <table class="store-ed-sizetable">
                <thead><tr><th>Size</th><th>Chest</th><th>Waist</th><th>Len</th></tr></thead>
                <tbody>
                  <tr><td>S</td><td>94</td><td>74</td><td>142</td></tr>
                  <tr><td>M</td><td>98</td><td>78</td><td>144</td></tr>
                  <tr><td>L</td><td>104</td><td>84</td><td>146</td></tr>
                  <tr><td>XL</td><td>110</td><td>90</td><td>148</td></tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>`
      : `<a class="store-card-image" href="/product.html?id=${id}" aria-label="View ${escapeHtml(product.name)}"><img src="/${escapeHtml(product.img)}" alt="${escapeHtml(product.name)}" loading="lazy"></a>${galleryHtml}`;
    return `<article class="store-card${renderBoard ? ' has-editorial' : ''}" data-product-card data-default-color="${escapeHtml(firstColor)}" data-default-img="${escapeHtml(product.img)}" data-color-images="${colorImagesJson}" data-style="${escapeHtml(style)}">
      ${boardHtml}
      <div class="store-shade-stripe" style="background:${firstHex}" aria-hidden="true"></div>
      <div class="store-shade-bar">
        <div class="store-shade-info">
          <span class="store-shade-swatch" style="background:${firstHex}" aria-hidden="true"></span>
          <div class="store-shade-text">
            <span class="store-shade-name">${escapeHtml(firstColor)}</span>
            <span class="store-shade-note">Color shown in photo</span>
          </div>
        </div>
        <button type="button" class="store-shade-reset" hidden>Reset</button>
      </div>
      <div class="store-card-copy">
        <p>${escapeHtml(eyebrow)}</p>
        <h3><a href="/product.html?id=${id}">${escapeHtml(product.name)}</a></h3>
        ${price ? `<p class="store-card-price">${price}</p>` : ''}
        <p>${escapeHtml(product.desc || '')}</p>
        <div class="store-swatch-row" role="group" aria-label="Shade preview for ${escapeHtml(product.name)}">${swatches}</div>
        <label>Colour<select data-color="${escapeHtml(product.id)}" aria-label="Colour for ${escapeHtml(product.name)}">${colors}</select></label>
        <label>Size<select data-size="${escapeHtml(product.id)}" aria-label="Size for ${escapeHtml(product.name)}">${sizes || '<option value="Not specified">Not specified</option>'}</select></label>
        <div class="store-card-actions"><button type="button" class="store-add" data-store-add="${escapeHtml(product.id)}">Add to bag</button><a href="/product.html?id=${id}">View design details</a></div>
        <span class="store-status" role="status" aria-live="polite"></span>
      </div>
    </article>`;
  }

  function wireColorPreviews(container) {
    container.querySelectorAll('.store-card').forEach(card => {
      const defaultColor = card.dataset.defaultColor || '';
      const defaultImg = card.dataset.defaultImg || '';
      let colorImages = {};
      try {
        colorImages = JSON.parse(card.dataset.colorImages || '{}') || {};
      } catch {
        colorImages = {};
      }
      const cardImg = card.querySelector('.store-card-image img');
      const cardVideo = card.querySelector('.store-card-image video');
      const select = card.querySelector('select[data-color]');
      const stripe = card.querySelector('.store-shade-stripe');
      const swatchBox = card.querySelector('.store-shade-swatch');
      const shadeName = card.querySelector('.store-shade-name');
      const shadeNote = card.querySelector('.store-shade-note');
      const resetBtn = card.querySelector('.store-shade-reset');
      const swatchBtns = card.querySelectorAll('.store-swatch-btn, .store-ed-colbtn');
      const thumbBtns = card.querySelectorAll('.store-thumb-btn, .store-ed-viewbtn, .store-ed-anglebtn');
      const showStillHero = () => {
        if (cardVideo) {
          cardVideo.hidden = true;
          cardVideo.pause?.();
        }
        if (cardImg) cardImg.hidden = false;
      };
      const showVideoHeroIfPresent = () => {
        if (!cardVideo) return;
        cardVideo.hidden = false;
        cardVideo.play?.().catch(() => {});
        if (cardImg) cardImg.hidden = true;
      };
      const resetHeroCrop = () => {
        if (!cardImg) return;
        cardImg.style.transform = '';
        cardImg.style.transformOrigin = '';
        cardImg.style.objectPosition = '';
      };
      const updateShade = chosen => {
        resetHeroCrop();
        showStillHero();
        const hex = colorHexFor(chosen);
        const isDefault = chosen === defaultColor;
        const matchedImg = colorImages[chosen] || '';
        const targetRel = matchedImg || defaultImg;
        const nextSrc = '/' + targetRel.replace(/^\/+/, '');
        if (cardImg && cardImg.getAttribute('src') !== nextSrc) {
          cardImg.src = nextSrc;
        }
        const zoomViews = Array.from(card.querySelectorAll('.store-ed-viewbtn')).filter(tb => tb.dataset.viewScale || tb.dataset.viewPos);
        thumbBtns.forEach(tb => {
          if (zoomViews.length && (tb.dataset.viewScale || tb.dataset.viewPos)) {
            tb.classList.toggle('is-active', tb === zoomViews[0]);
          } else {
            const tbClean = '/' + String(tb.dataset.thumbSrc || '').replace(/^\/+/, '');
            tb.classList.toggle('is-active', tbClean === nextSrc && !tb.dataset.viewScale);
          }
        });
        if (select && select.value !== chosen) select.value = chosen;
        if (stripe) stripe.style.backgroundColor = hex;
        if (swatchBox) swatchBox.style.backgroundColor = hex;
        if (shadeName) shadeName.textContent = chosen;
        if (shadeNote) {
          shadeNote.textContent = isDefault || matchedImg
            ? 'Color shown in photo'
            : `Shade preview · Photo shows ${defaultColor}`;
        }
        if (resetBtn) resetBtn.hidden = isDefault && !cardVideo;
        swatchBtns.forEach(btn => {
          btn.setAttribute('aria-pressed', String(btn.dataset.swatch === chosen));
          btn.classList.toggle('is-active', btn.dataset.swatch === chosen);
        });
      };
      swatchBtns.forEach(btn => {
        btn.addEventListener('click', () => updateShade(btn.dataset.swatch));
      });
      if (select) {
        select.addEventListener('change', () => updateShade(select.value));
      }
      const syncActiveThumb = (clickedBtn, srcPath) => {
        const clean = '/' + String(srcPath || '').replace(/^\/+/, '');
        thumbBtns.forEach(tb => {
          if (tb.dataset.viewScale || tb.dataset.viewPos) {
            tb.classList.toggle('is-active', tb === clickedBtn);
          } else {
            const tbClean = '/' + String(tb.dataset.thumbSrc || '').replace(/^\/+/, '');
            tb.classList.toggle('is-active', tbClean === clean && !tb.dataset.viewScale);
          }
        });
      };
      thumbBtns.forEach(tb => {
        tb.addEventListener('click', () => {
          const nextSrc = '/' + String(tb.dataset.thumbSrc || '').replace(/^\/+/, '');
          const viewScale = Number(tb.dataset.viewScale || 0);
          const viewPos = tb.dataset.viewPos || '';
          showStillHero();
          if (viewScale > 0 || viewPos) {
            if (cardImg && cardImg.getAttribute('src') !== nextSrc) cardImg.src = nextSrc;
            if (cardImg) {
              cardImg.style.objectPosition = viewPos || 'center top';
              cardImg.style.transformOrigin = viewPos || 'center center';
              cardImg.style.transform = viewScale > 1 ? `scale(${viewScale})` : '';
            }
            thumbBtns.forEach(btn => btn.classList.toggle('is-active', btn === tb));
            if (resetBtn) resetBtn.hidden = false;
            return;
          }
          resetHeroCrop();
          const matched = Object.entries(colorImages).find(([, img]) => ('/' + String(img).replace(/^\/+/, '')) === nextSrc);
          if (matched && !tb.classList.contains('store-ed-anglebtn')) {
            updateShade(matched[0]);
            if (resetBtn && cardVideo) resetBtn.hidden = false;
          } else {
            if (cardImg) cardImg.src = nextSrc;
            syncActiveThumb(tb, nextSrc);
            if (resetBtn) resetBtn.hidden = false;
          }
        });
      });
      if (resetBtn) {
        resetBtn.addEventListener('click', () => {
          resetHeroCrop();
          updateShade(defaultColor);
          if (cardVideo) {
            showVideoHeroIfPresent();
          } else if (cardImg) {
            cardImg.src = '/' + defaultImg.replace(/^\/+/, '');
          }
          const firstZoomThumb = Array.from(thumbBtns).find(tb => tb.dataset.viewScale || tb.dataset.viewPos);
          if (firstZoomThumb) {
            thumbBtns.forEach(btn => btn.classList.toggle('is-active', btn === firstZoomThumb));
          } else {
            thumbBtns.forEach(btn => btn.classList.remove('is-active'));
          }
          resetBtn.hidden = true;
        });
      }
    });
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
        const variantImg = (product.colorImages && product.colorImages[color]) || product.img;
        const existing = bag.find(item => item.variantId === variantId);
        if (existing) existing.qty = (Number(existing.qty) || 1) + 1;
        else bag.push({ id: product.id, variantId, name: product.name, color, size, cat: product.cat, img: variantImg, qty: 1 });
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
    wireColorPreviews(container);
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
        : collection === 'new-arrivals'
          ? Object.keys(newArrivalsStyles)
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
      wireColorPreviews(container);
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
    ensureGalleryStyles();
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
