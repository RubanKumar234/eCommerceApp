// Keep product cards usable if a third-party image disappears or blocks hotlinking.
const symbols = {
  Fashion: '👕', Mobiles: '📱', Electronics: '🎧', Beauty: '🧴', Home: '🏠',
  Appliances: '🔌', Toys: '🧸', Food: '🍎', Sports: '⚽', Furniture: '🪑', Books: '📚',
};

const escapeXml = value => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;',
})[char]);

export function productImageFallback(product) {
  const symbol = symbols[product.category] || '🛍️';
  const title = escapeXml(product.name || 'Product');
  const category = escapeXml(product.category || 'ShopNow');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600"><rect width="600" height="600" fill="#f7f5f5"/><circle cx="300" cy="250" r="142" fill="#fff"/><text x="300" y="295" font-size="128" text-anchor="middle">${symbol}</text><text x="300" y="460" fill="#b30e27" font-family="sans-serif" font-size="20" text-anchor="middle">${category}</text><text x="300" y="500" fill="#262626" font-family="sans-serif" font-size="18" text-anchor="middle" textLength="460" lengthAdjust="spacingAndGlyphs">${title}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

export function handleProductImageError(event, product) {
  // The fallback is a data URI; removing the handler prevents retry loops.
  event.currentTarget.onerror = null;
  event.currentTarget.src = productImageFallback(product);
}
