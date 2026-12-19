import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// `base: './'` keeps asset URLs relative, so the build works on GitHub Pages
// (https://<user>.github.io/My-portfolio/) as well as on any custom domain.
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
});
