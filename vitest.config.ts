import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import tsconfigPaths from 'vite-tsconfig-paths';

export default defineConfig({
  plugins: [tsconfigPaths(), react()],
  resolve: {
    alias: {
      'server-only': new URL('./test/server-only.ts', import.meta.url).pathname,
    },
  },
  test: {
    clearMocks: true,
    environment: 'node',
    // Blank so tests never depend on a key in the shell; signing tests stub their own.
    env: { SFCL_API_SIGNING_KEY: '' },
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
    mockReset: true,
    restoreMocks: true,
  },
});
