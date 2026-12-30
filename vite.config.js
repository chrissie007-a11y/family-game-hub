import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';
// base './' so the built site works from any folder (GitHub Pages or Firebase Hosting).
// Three pages: the hub, Cozy Isles at cozy/ (the game from Claude, with a Firebase bridge),
// and the TV version at tv/.
// Each build gets a stamp, in the code and in version.json, so open tabs can
// tell when a newer version is live (src/update.js).
const build = Date.now().toString(36);
export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(build) },
  plugins: [{ name: 'version-file', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ build }) }); } }, {
    // The phone app's service worker (src/sw.js), told this build's stamp and files.
    name: 'service-worker', apply: 'build', enforce: 'post', generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /^assets\/.*\.(js|css)$/.test(f));
      const source = readFileSync(resolve(import.meta.dirname, 'src/sw.js'), 'utf8').replace("'__BUILD__'", JSON.stringify(build)).replace("['__FILES__']", JSON.stringify(files));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    } }],
  server: { host: true },
  build: { rollupOptions: { input: { main: resolve(import.meta.dirname, 'index.html'), cozy: resolve(import.meta.dirname, 'cozy/index.html'), tv: resolve(import.meta.dirname, 'tv/index.html') } } },
});
