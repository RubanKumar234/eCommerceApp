import express from 'express';
import { MongoClient } from 'mongodb';
import { createAuth } from './auth.js';
import { createOrders } from './orders.js';
import { products } from './products.js';

const app = express();
const port = Number(process.env.PORT ?? 3001);
const mongo = process.env.MONGODB_URI
  ? new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 })
  : null;

app.get('/api/health', (_request, response) => {
  response.json({ ok: true });
});

app.get('/api/health/db', async (_request, response) => {
  if (!mongo) return response.status(503).json({ ok: false, message: 'MongoDB URI is missing.' });

  try {
    await mongo.db(process.env.MONGODB_DATABASE ?? 'ecommerce').command({ ping: 1 });
    response.json({ ok: true });
  } catch {
    response.status(503).json({ ok: false, message: 'Could not connect to MongoDB.' });
  }
});

app.use('/api/auth', createAuth(mongo?.db(process.env.MONGODB_DATABASE ?? 'ecommerce')));
app.get('/api/products', (_req, res) => res.json({ products }));
app.use('/api/orders', createOrders(mongo?.db(process.env.MONGODB_DATABASE ?? 'ecommerce')));

app.use((error, _req, res, _next) => {
  if (error.status === 400 || error.status === 413) return res.status(error.status).json({ message: 'Invalid request body.' });
  console.error(error.name);
  res.status(503).json({ message: 'Account service unavailable. Check the MongoDB connection.' });
});

app.listen(port, '127.0.0.1', () => {
  console.log('API listening on http://127.0.0.1:' + port);
});

