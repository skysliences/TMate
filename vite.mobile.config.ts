import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/postcss';
import { fileURLToPath } from 'node:url';
export default defineConfig({
  define: { __TMATE_DISTRIBUTION__: '""', __TMATE_NATIVE_BUILD__: '0' },
  root: 'mobile',
  base: './',
  publicDir: '../public',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('.', import.meta.url)) } },
  css: { postcss: { plugins: [tailwindcss()] } },
  build: { outDir: '../www', emptyOutDir: true },
});
