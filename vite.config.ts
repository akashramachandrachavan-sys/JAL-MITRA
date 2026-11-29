import { cloudflare } from '@cloudflare/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `cloudflare()` runs the Worker (API) inside the real workerd runtime during
// `vite dev`, so the frontend and /api share one origin — exactly like production.
export default defineConfig({
  plugins: [react(), tailwindcss(), cloudflare()],
  build: {
    sourcemap: false,
    // Never inline assets as data: URIs; the CSP only allows files served from 'self'.
    assetsInlineLimit: 0,
  },
});
