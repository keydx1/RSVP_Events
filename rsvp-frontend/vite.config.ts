import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    /*
     * Bind every interface, not just `localhost`.
     *
     * Vite's default host resolves to a single loopback address — on Windows it
     * is [::1] only, which makes http://127.0.0.1:5173 refuse the connection
     * even though http://localhost:5173 works. Someone who types the IP instead
     * of the name gets an error page instead of the app, so both spellings have
     * to work. (It also lets a phone on the same network open the guest portal.)
     * Windows may ask once for firewall permission — allow it.
     */
    host: true,
    // The frontend only ever uses relative URLs (/api/...) — these two proxies
    // are the whole reason there is no hardcoded backend host in the source.
    proxy: {
      '/api': { target: 'http://127.0.0.1:8000', changeOrigin: true },
      '/sanctum': { target: 'http://127.0.0.1:8000', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
});
