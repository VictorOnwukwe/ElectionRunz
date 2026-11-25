import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: true,
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    // Three.js alone is ~600 kB minified; don't warn about the expected vendor size.
    chunkSizeWarningLimit: 800,
  },
});
