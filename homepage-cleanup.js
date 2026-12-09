/* Keep product cards clickable anywhere on the card without overwriting the header menu. */
document.addEventListener('click', (e) => {
  if (e.target.closest('select, button, input, a')) return;
  const card = e.target.closest('.store-card, [data-product-card]');
  if (!card) return;
  const link = card.querySelector('a[href*="product.html"]');
  if (link) {
    window.location.href = link.href;
  }
});
