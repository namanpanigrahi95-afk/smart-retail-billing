import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In development, any request to /api is forwarded to the Express server on port 5000
// base: '/smart-retail-billing/' when building for GitHub Pages (set by the deploy workflow)
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: { proxy: { '/api': 'http://localhost:5000' } },
});
