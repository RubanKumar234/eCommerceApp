export const CART_KEY = 'shopnow-cart-v1';
export const MAX_QUANTITY = 99;

// Keep only catalog IDs and quantities; prices and names always come from the catalog.
export function readCart(storage, products) {
  try {
    const saved = JSON.parse(storage.getItem(CART_KEY) || '[]');
    if (!Array.isArray(saved)) return [];
    const allowed = new Set(products.map(product => product.id));
    const seen = new Set();
    return saved.filter(item => {
      if (!item || !allowed.has(item.id) || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY) return false;
      seen.add(item.id);
      return true;
    }).map(({ id, quantity }) => ({ id, quantity }));
  } catch { return []; }
}

export function changeQuantity(cart, id, delta) {
  const existing = cart.find(item => item.id === id);
  if (!existing) return delta > 0 ? [...cart, { id, quantity: Math.min(delta, MAX_QUANTITY) }] : cart;
  return cart.flatMap(item => item.id !== id ? [item] : item.quantity + delta <= 0 ? [] : [{ ...item, quantity: Math.min(item.quantity + delta, MAX_QUANTITY) }]);
}
