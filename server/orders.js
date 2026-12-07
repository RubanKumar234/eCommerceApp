import express from 'express';
import { createHash } from 'node:crypto';
import { authenticatedUser } from './auth.js';
import { products } from './products.js';

const hash = value => createHash('sha256').update(value).digest('hex');
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
const guestSecret = value => typeof value === 'string' && value.length === 72 && uuid(value.slice(0, 36)) && uuid(value.slice(36));
const field = (value, max) => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= max ? value.trim() : null;
const publicOrder = ({ _id, items, address, status, paymentMethod, subtotal, delivery, total, createdAt }) => ({ id: _id, items, address, status, paymentMethod, subtotal, delivery, total, createdAt });

export function createOrders(db) {

  const router = express.Router();
  const orders = db?.collection('orders');
  router.use((req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!db) return res.status(503).json({ message: 'Order service is unavailable.' });
    if (req.method === 'POST') {

      if (!req.is('application/json')) return res.status(415).json({ message: 'Send JSON.' });
      const origin = req.get('origin');

      if (origin) {

        let allowed = false;
        try { allowed = new URL(origin).host === req.get('host') || origin === new URL(process.env.PUBLIC_APP_URL).origin; } catch { /* reject invalid origin */ }
        if (!allowed) return res.status(403).json({ message: 'Request origin is not allowed.' });
      }
    }
    next();

  });

  router.use(express.json({ limit: '16kb' }));
  router.get('/', async (req, res) => {
    const user = await authenticatedUser(db, req);
    if (!user) return res.status(401).json({ message: 'Please sign in to view your orders.' });
    const result = await orders.find({ userId: user._id }).sort({ createdAt: -1 }).limit(100).toArray();
    res.json({ orders: result.map(publicOrder) });
  });

  router.post('/', async (req, res) => {
    const { requestId, guestToken, items, address } = req.body ?? {};
    if (!uuid(requestId) || !guestSecret(guestToken) || !Array.isArray(items) || !items.length || items.length > products.length || !address || typeof address !== 'object') return res.status(400).json({ message: 'Invalid order details.' });
    const cleanAddress = { name: field(address.name, 100), email: field(address.email, 254)?.toLowerCase(), phone: field(address.phone, 20), line1: field(address.line1, 200), line2: typeof address.line2 === 'string' ? address.line2.trim().slice(0, 200) : '', city: field(address.city, 100), state: field(address.state, 100), pincode: field(address.pincode, 6), country: 'India' };
    if (!cleanAddress.name || !cleanAddress.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanAddress.email) || !cleanAddress.phone || !/^(?:\+91[\s-]?)?[6-9]\d{9}$/.test(cleanAddress.phone) || !cleanAddress.line1 || !cleanAddress.city || !cleanAddress.state || !/^\d{6}$/.test(cleanAddress.pincode ?? '')) return res.status(400).json({ message: 'Enter valid contact and Indian delivery address details.' });
    const seen = new Set();
    const cleanItems = [];
    for (const item of items) {
      const product = products.find(p => p.id === item?.id);
      if (!product || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) return res.status(400).json({ message: 'Invalid cart items.' });
      seen.add(item.id);
      cleanItems.push({ id: product.id, name: product.name, image: product.image, price: product.price, quantity: item.quantity });
    }

    const user = await authenticatedUser(db, req);
    const subtotal = cleanItems.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const order = { _id: requestId, userId: user?._id ?? null, guestTokenHash: user ? null : hash(guestToken), items: cleanItems, address: cleanAddress, status: 'Placed', paymentMethod: 'Cash on delivery', subtotal, delivery: 0, total: subtotal, createdAt: new Date() };
    order.requestHash = hash(JSON.stringify({ items: cleanItems, address: cleanAddress }));
    
    try { await orders.insertOne(order); }
    catch (error) {
      if (error.code !== 11000) throw error;
      const existing = await orders.findOne({ _id: requestId });
      const owner = user ? existing?.userId === user._id : !existing?.userId && existing?.guestTokenHash === hash(guestToken);
      if (!owner || existing.requestHash !== order.requestHash) return res.status(409).json({ message: 'This order request has already been used.' });
      return res.json({ order: publicOrder(existing), ...(!user ? { guestToken } : {}) });

    }
    res.status(201).json({ order: publicOrder(order), ...(!user ? { guestToken } : {}) });
  });

  async function authorizedOrder(req, id, secret) {
    if (!uuid(id)) return null;
    const user = await authenticatedUser(db, req);

    if (user) {
      const ownOrder = await orders.findOne({ _id: id, userId: user._id });
      if (ownOrder) return ownOrder;
    }

    if (!guestSecret(secret)) return null;
    return orders.findOne({ _id: id, userId: null, guestTokenHash: hash(secret) });
  }
  router.post('/lookup', async (req, res) => {

    const order = await authorizedOrder(req, req.body?.id, req.body?.token);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    res.json({ order: publicOrder(order) });
  });
  router.post('/:id/cancel', async (req, res) => {

    const order = await authorizedOrder(req, req.params.id, req.body?.token);
    if (!order) return res.status(404).json({ message: 'Order not found.' });
    await orders.updateOne({ _id: order._id }, { $set: { status: 'Cancelled' } });
    res.json({ order: publicOrder({ ...order, status: 'Cancelled' }) });
  });
  
  return router;
}
