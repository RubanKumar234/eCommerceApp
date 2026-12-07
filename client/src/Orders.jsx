import { useEffect, useState } from 'react';

const GUEST_ORDERS = 'shopnow-guest-orders-v1';
const PENDING_ORDER = 'shopnow-pending-order-v1';
const money = value => '₹' + Number(value).toLocaleString('en-IN');

async function api(path, body) {

  const response = await fetch('/api/' + path, body === undefined ? undefined : { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) { const error = Error(data.message || 'Request failed. Please try again.'); error.status = response.status; throw error; }
  return data;

}

function guestOrders() {
  try { const entries = JSON.parse(localStorage.getItem(GUEST_ORDERS) || '[]'); return Array.isArray(entries) ? entries.filter(e => typeof e.id === 'string' && typeof e.token === 'string') : []; } catch { return []; }
}

export function Checkout({ cart, cartItems, user, onBack, onPlaced }) {

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pending, setPending] = useState(() => { try { return JSON.parse(sessionStorage.getItem(PENDING_ORDER) || 'null'); } catch { return null; } });
  const subtotal = cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError('');
    try {

      let attempt = pending;

      if (!attempt) {

        const form = Object.fromEntries(new FormData(event.currentTarget));
        attempt = { requestId: crypto.randomUUID(), guestToken: crypto.randomUUID() + crypto.randomUUID(), items: cart.map(({ id, quantity }) => ({ id, quantity })), address: form };
        // Persist the exact request before sending so an uncertain network failure can be retried safely.
        sessionStorage.setItem(PENDING_ORDER, JSON.stringify(attempt));
        setPending(attempt);

      }

      const result = await api('orders', attempt);

      if (result.guestToken) {

        const saved = guestOrders().filter(entry => entry.id !== result.order.id);
        saved.push({ id: result.order.id, token: result.guestToken });
        localStorage.setItem(GUEST_ORDERS, JSON.stringify(saved));

      }

      sessionStorage.removeItem(PENDING_ORDER);
      setPending(null);
      onPlaced(result.order);

    } catch (e) {

      if (e.status >= 400 && e.status < 500 && e.status !== 429) {

        sessionStorage.removeItem(PENDING_ORDER);
        setPending(null);
      }

      setError(e.message === 'Failed to fetch' ? 'Connection failed. Retry this same order to avoid creating a duplicate.' : e.message);

    }
    finally { setBusy(false); }

  }
  return <main className="content order-page"><button className="text-button" onClick={onBack} disabled={busy}>← Back to cart</button><h1>Checkout</h1><p>Delivery within India · Cash on delivery · Free delivery</p><div className="checkout-layout"><form className="checkout-form" onSubmit={submit}>
    <h2>Delivery details</h2>{pending && <><p role="status">A previous order attempt is pending. Retry it to check whether it was placed, or edit the details to start a new attempt.</p><button type="button" className="text-button" disabled={busy} onClick={() => { if (window.confirm('The previous order may already have been placed. Check Your orders before starting another attempt to avoid a duplicate. Edit details anyway?')) { sessionStorage.removeItem(PENDING_ORDER); setPending(null); } }}>Edit delivery details</button></>}
    <fieldset disabled={busy || !!pending}><label>Full name<input defaultValue={pending?.address?.name || ''} name="name" required maxLength={100} autoComplete="name" /></label><label>Email address<input name="email" type="email" required maxLength={254} autoComplete="email" defaultValue={pending?.address?.email || user?.identifier || ''} /></label><label>Mobile number<input defaultValue={pending?.address?.phone || ''} name="phone" type="tel" required maxLength={20} autoComplete="tel" placeholder="10-digit mobile number" /></label><label>Address line 1<input defaultValue={pending?.address?.line1 || ''} name="line1" required maxLength={200} autoComplete="address-line1" /></label><label>Address line 2 (optional)<input defaultValue={pending?.address?.line2 || ''} name="line2" maxLength={200} autoComplete="address-line2" /></label><label>City<input defaultValue={pending?.address?.city || ''} name="city" required maxLength={100} autoComplete="address-level2" /></label><label>State<input defaultValue={pending?.address?.state || ''} name="state" required maxLength={100} autoComplete="address-level1" /></label><label>PIN code<input defaultValue={pending?.address?.pincode || ''} name="pincode" required pattern="[0-9]{6}" inputMode="numeric" maxLength={6} autoComplete="postal-code" /></label><label>Country<input value="India" readOnly /></label></fieldset>
    {error && <p role="alert" className="order-error">{error}</p>}<button className="primary" type="submit" disabled={busy || (!cart.length && !pending)}>{busy ? 'Placing order…' : pending ? 'Retry order' : 'Place order · Cash on delivery'}</button>
  </form><aside className="order-summary"><h2>Order summary</h2>{cartItems.map(item => <p key={item.id}><span>{item.name} × {item.quantity}</span><strong>{money(item.price * item.quantity)}</strong></p>)}<p><span>Delivery</span><strong>Free</strong></p><p className="order-summary-total"><span>Total</span><strong>{money(subtotal)}</strong></p><small>Sample catalogue. Final price is confirmed by the server when the order is placed.</small></aside></div></main>;
}

export function Orders({ user, onBack, initialOrder }) {

  const [orders, setOrders] = useState(initialOrder ? [initialOrder] : []);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');

  async function load() {
    setLoading(true); setError('');
    try {
      const entries = guestOrders();
      const [account, ...guestResults] = await Promise.all([user ? api('orders') : Promise.resolve({ orders: [] }), ...entries.map(entry => api('orders/lookup', entry).catch(() => null))]);
      const found = [...account.orders, ...guestResults.filter(Boolean).map(result => result.order)];
      setOrders([...new Map(found.map(order => [order.id, order])).values()]);
    } catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { void load(); }, [user?.identifier]);

  async function cancel(order) {
    setBusyId(order.id); setError('');
    try {
      const token = guestOrders().find(entry => entry.id === order.id)?.token;
      const result = await api('orders/' + encodeURIComponent(order.id) + '/cancel', token ? { token } : {});
      setOrders(current => current.map(item => item.id === order.id ? result.order : item));
    } catch (e) { setError(e.message); }
    finally { setBusyId(''); }
  }
  return <main className="content order-page">
    <button className="text-button" onClick={onBack}>← Continue shopping</button>
    <h1>Your orders</h1><p>Orders placed as a guest are available in this browser.
      </p>{loading && <p role="status">Loading orders…</p>}{error && <p role="alert" className="order-error">{error}</p>}{!loading && !orders.length && 
      <div className="empty"><h2>No orders yet</h2><p>Your orders will appear here.</p></div>}{orders.map(order => <article className="order-card" key={order.id}><div className="order-card-head"><div><h2>Order {order.id}</h2><p>{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.paymentMethod === 'cod' ? 'Cash on delivery' : order.paymentMethod}</p></div>
      <strong className="order-status">{order.status}</strong></div><ul>{order.items.map((item, index) => <li key={item.id || index}>{item.name} × {item.quantity}</li>)}</ul><p><strong>Total: {money(order.total)}</strong></p>{order.status?.toLowerCase() !== 'cancelled' && 
      <button className="text-button" disabled={!!busyId} onClick={() => cancel(order)}>{busyId === order.id ? 'Cancelling…' : 'Cancel order'}</button>}</article>)}
      </main>;
  
}
