import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

// The app version (package.json), shown on feedback reports.
const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

// Static-output build: everything is served as plain files, no server runtime.
// `base: './'` makes asset URLs relative so the site works from any path on the NAS.
export default defineConfig({
  plugins: [react()],
  base: './',
  define: { __APP_VERSION__: JSON.stringify(version) },
  build: {
    target: 'es2020',
    // Three.js is large; raise the warning limit rather than splitting the engine,
    // which would hurt startup on a LAN-served static site anyway.
    chunkSizeWarningLimit: 1200,
  },
});
