import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import express from 'express';

const derive = promisify(scrypt);
const hour = 60 * 60 * 1000;
const sessionAge = 7 * 24 * hour;
const cookieName = 'ecommerce_session';
const token = () => randomBytes(32).toString('base64url');
const digest = value => createHash('sha256').update(value).digest('hex');
const validToken = value => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
const validPassword = value => typeof value === 'string' && value.length >= 8 && value.length <= 128;
const email = value => typeof value === 'string' && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim()) ? value.trim().toLowerCase() : null;

async function hashPassword(password, salt = randomBytes(16).toString('hex')) {
  const key = await derive(password, salt, 64);
  return { salt, key: key.toString('hex') };
}
async function passwordMatches(password, stored) {
  const expected = stored ?? { salt: '0'.repeat(32), key: '0'.repeat(128) };
  const actual = await hashPassword(password, expected.salt);
  const expectedKey = Buffer.from(expected.key, 'hex');
  return expectedKey.length === 64 && timingSafeEqual(Buffer.from(actual.key, 'hex'), expectedKey);
}

export async function authenticatedUser(db, req) {
  if (!db) return null;
  const value = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  if (!validToken(value)) return null;
  const session = await db.collection('sessions').findOne({ _id: digest(value), expiresAt: { $gt: new Date() } });
  return session && await db.collection('users').findOne({ _id: session.userId, version: session.version });
}

export function createAuth(db) {
  const router = express.Router();
  const users = db?.collection('users');
  const sessions = db?.collection('sessions');
  const limits = db?.collection('auth_limits');
  const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/' };

  router.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); if (!db) return res.status(503).json({ message: 'Configure MongoDB to use accounts.' }); next(); });
  router.use(async (req, res, next) => {
    if (req.method !== 'POST') return next();
    if (!req.is('application/json')) return res.status(415).json({ message: 'Send JSON.' });
    const origin = req.get('origin');
    if (origin) {
      let allowed = false;
      try { allowed = new URL(origin).origin === `${req.protocol}://${req.get('host')}` || (process.env.PUBLIC_APP_URL && origin === new URL(process.env.PUBLIC_APP_URL).origin); } catch { /* reject malformed origin */ }
      if (!allowed) return res.status(403).json({ message: 'Request origin is not allowed.' });
    }
    // Fixed windows stored in MongoDB remain effective across worker restarts.
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    const bucket = Math.floor(now / windowMs);
    const id = digest(`${req.ip}:${req.path}:${bucket}`);
    const result = await limits.findOneAndUpdate({ _id: id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) } }, { upsert: true, returnDocument: 'after' });
    if (result.count > 25) return res.status(429).json({ message: 'Too many requests. Try again in a few minutes.' });
    next();
  });
  router.use(express.json({ limit: '8kb' }));
  function sessionId(req) {
    const value = req.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
    return validToken(value) ? digest(value) : null;
  }
  async function sessionUser(req) {
    const id = sessionId(req);
    const session = id && await sessions.findOne({ _id: id, expiresAt: { $gt: new Date() } });
    return session && await users.findOne({ _id: session.userId, version: session.version });
  }
  async function startSession(req, res, user) {
    const previous = sessionId(req);
    if (previous) await sessions.deleteOne({ _id: previous });
    const secret = token();
    await sessions.insertOne({ _id: digest(secret), userId: user._id, version: user.version, expiresAt: new Date(Date.now() + sessionAge) });
    res.cookie(cookieName, secret, { ...cookieOptions, maxAge: sessionAge });
  }
  // Index creation is idempotent and happens once per router instance.
  let indexPromise;
  router.use(async (_req, _res, next) => {
    indexPromise ??= Promise.all([sessions.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }), limits.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })]).catch(error => { indexPromise = undefined; throw error; });
    await indexPromise; next();
  });
  router.get('/me', async (req, res) => { const user = await sessionUser(req); res.json({ user: user ? { identifier: user._id } : null }); });
  router.post('/signup', async (req, res) => {
    const identifier = email(req.body?.identifier), password = req.body?.password;
    if (!identifier || !validPassword(password)) return res.status(400).json({ message: 'Enter a valid email and a password of 8–128 characters.' });
    const user = { _id: identifier, password: await hashPassword(password), version: token() };
    try { await users.insertOne(user); }
    catch (error) { if (error.code === 11000) return res.status(409).json({ message: 'That account already exists. Try signing in.' }); throw error; }
    await startSession(req, res, user);
    res.status(201).json({ user: { identifier } });
  });
  router.post('/login', async (req, res) => {
    const identifier = email(req.body?.identifier), password = req.body?.password;
    if (!identifier || !validPassword(password)) return res.status(401).json({ message: 'Invalid email or password.' });
    const user = await users.findOne({ _id: identifier });
    if (!(await passwordMatches(password, user?.password)) || !user) return res.status(401).json({ message: 'Invalid email or password.' });
    await startSession(req, res, user); res.json({ user: { identifier } });
  });
  router.post('/logout', async (req, res) => { const id = sessionId(req); if (id) await sessions.deleteOne({ _id: id }); res.clearCookie(cookieName, cookieOptions); res.status(204).end(); });
  router.post('/logout-all', async (req, res) => {
    const user = await sessionUser(req); if (!user) return res.status(401).json({ message: 'Please sign in.' });
    await users.updateOne({ _id: user._id }, { $set: { version: token() } }); res.clearCookie(cookieName, cookieOptions); res.status(204).end();
  });
  router.post('/change-password', async (req, res) => {
    const user = await sessionUser(req); if (!user) return res.status(401).json({ message: 'Please sign in.' });
    const { currentPassword, password } = req.body ?? {};
    if (!validPassword(currentPassword) || !validPassword(password)) return res.status(400).json({ message: 'Use passwords of 8–128 characters.' });
    if (!await passwordMatches(currentPassword, user.password)) return res.status(401).json({ message: 'Current password is incorrect.' });
    const updated = await hashPassword(password);
    await users.updateOne({ _id: user._id, version: user.version }, { $set: { password: updated, version: token() }, $unset: { reset: '' } });
    res.clearCookie(cookieName, cookieOptions); res.json({ message: 'Password changed. Please sign in again.' });
  });
  return router;
}
