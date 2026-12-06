import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Dev server on 5173. Every /api call (including the SSE stream) is proxied to VITE_API.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api = process.env.VITE_API || env.VITE_API || 'http://127.0.0.1:8000';
  const proxy = { '/api': { target: api, changeOrigin: true } };
  return {
    plugins: [react(), tailwindcss()],
    server: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
    preview: { host: '127.0.0.1', port: 5173, strictPort: true, proxy },
    build: { chunkSizeWarningLimit: 1600 },
  };
});
