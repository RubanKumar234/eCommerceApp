import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import express from 'express';
import { MongoClient } from 'mongodb';
import { createAuth, authenticatedUser } from './auth.js';

test('email and password account lifecycle, including existing unverified accounts', async t => {
  if (!process.env.MONGODB_URI) return t.skip('MONGODB_URI is not configured');
  const mongo = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 3000 });
  const db = mongo.db(process.env.MONGODB_DATABASE ?? 'ecommerce');
  const identifier = `test-${randomUUID()}@example.invalid`;
  const app = express(); app.use('/api/auth', createAuth(db));
  app.get('/api/protected', async (req, res) => res.json({ user: await authenticatedUser(db, req) ? 'signed-in' : null }));
  app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ message: 'Test server error' }); });
  const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api/`;
  async function call(path, body, cookie) {
    const result = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
    return { status: result.status, cookie: result.headers.get('set-cookie')?.split(';')[0], data: result.status === 204 ? null : await result.json() };
  }
  try {
    let r = await call('auth/signup', { identifier, password: '1234567' }); assert.equal(r.status, 400);
    r = await call('auth/signup', { identifier, password: 'pass1234' });
    assert.equal(r.status, 201); assert.equal(r.data.user.identifier, identifier); assert.ok(r.cookie); const signupCookie = r.cookie;
    r = await call('auth/me', null, signupCookie); assert.equal(r.data.user.identifier, identifier);
    r = await call('protected', null, signupCookie); assert.equal(r.data.user, 'signed-in');
    r = await call('auth/signup', { identifier, password: 'pass1234' }); assert.equal(r.status, 409);
    r = await call('auth/logout', {}, signupCookie); assert.equal(r.status, 204);
    r = await call('auth/me', null, signupCookie); assert.equal(r.data.user, null);
    await db.collection('users').updateOne({ _id: identifier }, { $set: { verified: false } });
    r = await call('auth/login', { identifier, password: 'wrong-password-123' }); assert.equal(r.status, 401);
    r = await call('auth/login', { identifier, password: 'pass1234' }); assert.equal(r.status, 200); const cookie = r.cookie;
    r = await call('protected', null, cookie); assert.equal(r.data.user, 'signed-in');
    r = await call('auth/change-password', { currentPassword: 'pass1234', password: 'changed-password-789' }, cookie); assert.equal(r.status, 200);
    r = await call('auth/me', null, cookie); assert.equal(r.data.user, null);
    r = await call('auth/login', { identifier, password: 'changed-password-789' }); assert.equal(r.status, 200); const cookie2 = r.cookie;
    r = await call('auth/logout-all', {}, cookie2); assert.equal(r.status, 204);
    r = await call('auth/me', null, cookie2); assert.equal(r.data.user, null);
    r = await call('auth/signup', { identifier: '9876543210', password: 'pass1234' }); assert.equal(r.status, 400);
  } finally {
    await db.collection('sessions').deleteMany({ userId: identifier }); await db.collection('users').deleteOne({ _id: identifier });
    await mongo.close(); await new Promise(resolve => server.close(resolve));
  }
});
