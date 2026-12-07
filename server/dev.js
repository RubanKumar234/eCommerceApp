// Keep this starter separate from other local applications using port 3001.
process.env.PORT = process.env.ECOMMERCE_PORT ?? '3002';
await import('./index.js');
