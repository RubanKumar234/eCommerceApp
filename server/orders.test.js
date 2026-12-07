import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import express from 'express';
import { MongoClient } from 'mongodb';
import { createOrders } from './orders.js';

test('guest and account order isolation, pricing, retries and cancellation', async t => {
  if (!process.env.MONGODB_URI) return t.skip('MONGODB_URI is not configured');
  const mongo = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  const db = mongo.db(process.env.MONGODB_DATABASE ?? 'ecommerce');
  const app = express(); app.use('/api/orders', createOrders(db));
  app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ message: 'Test error' }); });
  const server = app.listen(0, '127.0.0.1'); await new Promise(r => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}/api/orders`;
  const ids = [randomUUID(), randomUUID()];
  const user = `order-test-${randomUUID()}@example.invalid`;
  const session = randomBytes(32).toString('base64url'), sessionId = createHash('sha256').update(session).digest('hex');
  const cookie = `ecommerce_session=${session}`;
  const guestToken = randomUUID() + randomUUID();
  const body = { requestId: ids[0], guestToken, items: [{ id: 1, quantity: 2, price: 1 }], address: { name:'Test User', email:'test@example.invalid', phone:'9876543210', line1:'1 Test Road', city:'Mumbai', state:'Maharashtra', pincode:'400001' } };
  async function call(path, data, auth) {
    const response = await fetch(base + path, { method: data ? 'POST' : 'GET', headers: { ...(data ? { 'Content-Type': 'application/json' } : {}), ...(auth ? { cookie: auth } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
    return { status: response.status, body: await response.json() };
  }
  try {
    await db.collection('users').insertOne({ _id: user, version: 'v', verified: true });
    await db.collection('sessions').insertOne({ _id: sessionId, userId: user, version: 'v', expiresAt: new Date(Date.now()+60000) });
    let r = await call('/', body); assert.equal(r.status, 201); assert.equal(r.body.order.total, 4998);
    r = await call('/', body); assert.equal(r.status, 200); assert.equal(await db.collection('orders').countDocuments({ _id: ids[0] }), 1);
    r = await call('/', { ...body, items:[{id:1,quantity:3}] }); assert.equal(r.status, 409);
    r = await call('/lookup', { id:ids[0], token: randomUUID()+randomUUID() }); assert.equal(r.status, 404);
    r = await call('/lookup', { id:ids[0], token:guestToken }); assert.equal(r.status, 200);
    r = await call('/'+ids[0]+'/cancel', {token:guestToken}); assert.equal(r.body.order.status, 'Cancelled');
    r = await call('/', {...body, requestId:ids[1]}, cookie); assert.equal(r.status, 201);
    r = await call('/', null, cookie); assert.equal(r.body.orders.length >= 1, true); assert.equal(r.body.orders.some(x => x.id === ids[1]), true); assert.equal(r.body.orders.some(x => x.id === ids[0]), false);
    r = await call('/lookup', {id:ids[1],token:guestToken}); assert.equal(r.status, 404);
    r = await call('/'+ids[1]+'/cancel', {}, cookie); assert.equal(r.body.order.status, 'Cancelled');
    r = await call('/', { ...body, requestId:randomUUID(), address:{...body.address,pincode:'bad'} }); assert.equal(r.status, 400);
  } finally {
    await db.collection('orders').deleteMany({_id:{$in:ids}});
    await db.collection('users').deleteOne({_id:user}); await db.collection('sessions').deleteOne({_id:sessionId});
    await mongo.close(); await new Promise(r=>server.close(r));
  }
});
