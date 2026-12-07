import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Preserve the browser-facing Host so the API can validate the request Origin.
  server: { proxy: { '/api': { target: 'http://127.0.0.1:3002', changeOrigin: false } } },
});
