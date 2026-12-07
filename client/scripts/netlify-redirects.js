import { writeFile } from 'node:fs/promises';

// The public backend URL is build configuration, never a database credential.
let target;
try {
  target = new URL(process.env.BACKEND_ORIGIN);
  if (target.protocol !== 'https:' || target.username || target.password || target.pathname !== '/' || target.search || target.hash) throw new Error();
} catch {
  throw new Error('Set BACKEND_ORIGIN to the HTTPS origin of the EC2 API, e.g. https://api.example.com');
}

await writeFile(new URL('../dist/_redirects', import.meta.url), `/api/* ${target.origin}/api/:splat 200\n`);
