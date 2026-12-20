import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// base './' so the built site works from any folder (GitHub Pages or Firebase Hosting).
// Two pages: the hub, and Cozy Isles at cozy/ (the game from Claude, with a Firebase bridge).
export default defineConfig({
  base: './',
  server: { host: true },
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), cozy: resolve(import.meta.dirname, 'cozy/index.html') } } },
});
