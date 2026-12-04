import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';

export default defineConfig(({ mode }) => ({
  // Capacitor loads the built app from a local WebView origin, so its assets
  // must resolve relative to index.html. Web builds keep root-relative paths.
  base: mode === 'capacitor' ? './' : '/',
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
}));
