import { describe, expect, it } from 'vitest';
import { parseServerEnv } from '@/server/env';

describe('server configuration', () => {
  it('applies South African defaults', () => {
    const env = parseServerEnv({ DATABASE_URL: 'postgres://app_rw:x@localhost:5432/smartfleet' });
    expect(env.DEFAULT_TIMEZONE).toBe('Africa/Johannesburg');
    expect(env.DEFAULT_CURRENCY).toBe('ZAR');
  });

  it('names missing or invalid variables without echoing their values', () => {
    expect(() => parseServerEnv({})).toThrow(/DATABASE_URL/);
    const secretish = 'mysql://root:hunter2@db/prod';
    let message = '';
    try {
      parseServerEnv({ DATABASE_URL: secretish });
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toMatch(/DATABASE_URL: must be a postgres:\/\/ URL/);
    expect(message).not.toContain('hunter2');
  });
});
