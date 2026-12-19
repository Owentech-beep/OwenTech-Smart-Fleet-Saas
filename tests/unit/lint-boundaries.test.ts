// The lint rule that keeps database access inside src/server/data (ADR 0001, CLAUDE.md rule 1).
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: process.cwd() });

async function restrictedImports(code: string, filePath: string): Promise<number> {
  const [result] = await eslint.lintText(code, { filePath });
  return result!.messages.filter((m) => m.ruleId === 'no-restricted-imports').length;
}

describe('data-layer boundary', () => {
  const forbidden = [
    "import { Pool } from 'pg';",
    "import { drizzle } from 'drizzle-orm/node-postgres';",
    "import { sql } from 'drizzle-orm';",
    "import { withTenant } from '@/server/data/tenant';",
    "import { getDatabase } from '@/server/data/db';",
    "import { provision } from '../../tools/db/lib';",
  ];

  for (const code of forbidden) {
    it(`blocks \`${code}\` in app code`, async () => {
      expect(await restrictedImports(`${code}\nexport {};\n`, 'src/app/example/page.tsx')).toBe(1);
      expect(await restrictedImports(`${code}\nexport {};\n`, 'src/server/jobs/example.ts')).toBe(1);
    });
  }

  it('allows the public data-layer index in app code', async () => {
    const code = "import { checkDatabase } from '@/server/data';\nexport { checkDatabase };\n";
    expect(await restrictedImports(code, 'src/app/example/page.tsx')).toBe(0);
  });

  it('allows the data layer itself to use the database client', async () => {
    const code =
      "import { sql } from 'drizzle-orm';\nimport { getDatabase } from './db';\nexport { sql, getDatabase };\n";
    expect(await restrictedImports(code, 'src/server/data/example.ts')).toBe(0);
  });
});
