import { defineConfig } from 'vite';

// Served from GitHub Pages at https://azweezey.github.io/mesa-nights-vr/
export default defineConfig({
  base: '/mesa-nights-vr/',
  build: { target: ['es2020', 'chrome100'], modulePreload: { polyfill: false }, outDir: 'dist', chunkSizeWarningLimit: 900 },
  preview: { host: '0.0.0.0', port: 4330, strictPort: true, allowedHosts: true },
});
