import { defineConfig } from 'vite';
import { resolve } from 'node:path';
// base './' so the built site works from any folder (GitHub Pages or Firebase Hosting).
// Two pages: the hub, and Cozy Isles at cozy/ (the game from Claude, with a Firebase bridge).
// Each build gets a stamp, in the code and in version.json, so open tabs can
// tell when a newer version is live (src/update.js).
const build = Date.now().toString(36);
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [{ name: 'version-file', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); } }],
  server: { host: true },
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), cozy: resolve(import.meta.dirname, 'cozy/index.html') } } },
});
