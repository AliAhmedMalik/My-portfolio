import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const page = (path) => fileURLToPath(new URL(path, import.meta.url));

// `base: './'` keeps asset URLs relative, so the build works on GitHub Pages
// (https://<user>.github.io/My-portfolio/) as well as on any custom domain.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 900, // three.js, loaded only by the Christmas page
    rollupOptions: {
      input: {
        main: page('./index.html'),
        christmas: page('./christmas/index.html'), // served at /christmas/
      },
    },
  },
});
