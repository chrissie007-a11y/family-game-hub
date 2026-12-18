import { defineConfig } from 'vite';
// base './' so the built site works from any folder (GitHub Pages or Firebase Hosting).
export default defineConfig({ base: './', server: { host: true } });
