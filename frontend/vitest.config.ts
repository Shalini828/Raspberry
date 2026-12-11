import { configDefaults, defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  test: { environment: 'jsdom', setupFiles: ['./src/test/setup.ts'], restoreMocks: true,
    // Unit tests expect demo data; ignore VITE_APP_MODE=api from a developer's frontend/.env.
    env: { VITE_APP_MODE: 'mock' },
    // Playwright browser specs live in e2e/ and run with `npm run test:e2e`, not Vitest.
    exclude: [...configDefaults.exclude, 'e2e/**'] },
});
