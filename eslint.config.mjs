import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const dataLayerOnly =
  'Database access lives in src/server/data (CLAUDE.md rule 1). Call a data-layer function that takes a TenantContext.';

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    '.next/**',
    'node_modules/**',
    'coverage/**',
    '.pgdata/**',
    'prototype/**',
    'db/migrations/**',
    'next-env.d.ts',
    'website/public/**',
    'website/dist/**',
    'website/.taste-skill/**',
    'website/shots/**',
  ]),
  {
    // Application code may reach the database only through the data layer's public index.
    files: ['src/**/*.{ts,tsx}'],
    ignores: ['src/server/data/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: [
            { name: 'pg', message: dataLayerOnly },
            { name: 'drizzle-orm', message: dataLayerOnly },
            { name: 'postgres', message: dataLayerOnly },
          ],
          patterns: [
            { group: ['pg/*', 'drizzle-orm/*'], message: dataLayerOnly },
            {
              group: ['@/server/data/*', '**/server/data/*', './data/*', '../data/*'],
              message: 'Import from "@/server/data" (its public index) only.',
            },
            {
              group: ['**/tools/*', '**/tools/**'],
              message: 'tools/ holds admin scripts with migrator credentials; app code must not import them.',
            },
          ],
        },
      ],
    },
  },
]);
