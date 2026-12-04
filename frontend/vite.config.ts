import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://161.33.22.71:7658', changeOrigin: true },
      '/upload': { target: 'http://161.33.22.71:7658', changeOrigin: true },
      '/file': { target: 'http://161.33.22.71:7658', changeOrigin: true },
      '/dav': { target: 'http://161.33.22.71:7658', changeOrigin: true },
      '/random': { target: 'http://161.33.22.71:7658', changeOrigin: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
