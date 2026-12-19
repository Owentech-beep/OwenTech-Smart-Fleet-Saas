import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@/': path.resolve(import.meta.dirname, 'src') + '/',
      // The data layer imports 'server-only' so it can never be bundled into a browser component.
      // Outside Next.js that package throws on import, so tests get an empty stand-in.
      'server-only': path.resolve(import.meta.dirname, 'tests/setup/server-only.ts'),
    },
  },
  test: {
    globalSetup: ['tests/setup/global.ts'],
    setupFiles: ['tests/setup/env.ts'],
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // Starting Postgres and migrating takes a few seconds on Windows.
    hookTimeout: 120_000,
    testTimeout: 30_000,
  },
});
