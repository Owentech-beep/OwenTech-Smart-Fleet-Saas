import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  passwordProblem,
  randomToken,
  sha256,
  verifyPassword,
} from '@/server/auth/crypto';
import {
  base32Decode,
  base32Encode,
  hashRecoveryCode,
  hotp,
  newRecoveryCodes,
  newTotpSecret,
  totpStep,
  verifyTotp,
} from '@/server/auth/totp';

const RFC_SECRET = Buffer.from('12345678901234567890');

describe('HOTP (RFC 4226 appendix D)', () => {
  const expected = [
    '755224',
    '287082',
    '359152',
    '969429',
    '338314',
    '254676',
    '287922',
    '162583',
    '399871',
    '520489',
  ];
  expected.forEach((code, counter) => {
    it(`counter ${counter} gives ${code}`, () => expect(hotp(RFC_SECRET, counter)).toBe(code));
  });
});

describe('TOTP (RFC 6238 appendix B, SHA-1, 8 digits)', () => {
  const vectors: [number, string][] = [
    [59, '94287082'],
    [1111111109, '07081804'],
    [1111111111, '14050471'],
    [1234567890, '89005924'],
    [2000000000, '69279037'],
    [20000000000, '65353130'],
  ];
  for (const [t, code] of vectors) {
    it(`T=${t} gives ${code}`, () => expect(hotp(RFC_SECRET, totpStep(t * 1000), 8)).toBe(code));
  }
});

describe('verifyTotp', () => {
  const secret = base32Encode(RFC_SECRET);
  const at = 1_800_000_000_000;
  const step = totpStep(at);
  const code = (s: number) => hotp(RFC_SECRET, s);

  it('accepts the current code and one step either side, and returns the step used', () => {
    expect(verifyTotp(secret, code(step), at, null)).toBe(step);
    expect(verifyTotp(secret, code(step - 1), at, null)).toBe(step - 1);
    expect(verifyTotp(secret, code(step + 1), at, null)).toBe(step + 1);
  });

  it('refuses codes two steps away, malformed codes and reuse of a step', () => {
    expect(verifyTotp(secret, code(step - 2), at, null)).toBeNull();
    expect(verifyTotp(secret, code(step + 2), at, null)).toBeNull();
    expect(verifyTotp(secret, '12345', at, null)).toBeNull();
    expect(verifyTotp(secret, 'abcdef', at, null)).toBeNull();
    expect(verifyTotp(secret, code(step), at, step)).toBeNull();
    expect(verifyTotp(secret, code(step - 1), at, step - 1)).toBeNull();
  });

  it('tolerates spaces in the typed code', () => {
    const c = code(step);
    expect(verifyTotp(secret, `${c.slice(0, 3)} ${c.slice(3)}`, at, null)).toBe(step);
  });
});

describe('base32 and secrets', () => {
  it('round-trips', () => {
    for (let i = 0; i < 20; i++) {
      const b = crypto.randomBytes(i);
      expect(base32Decode(base32Encode(b))).toEqual(b);
    }
  });

  it('makes 160-bit secrets and 10 distinct recovery codes', () => {
    expect(base32Decode(newTotpSecret())).toHaveLength(20);
    const codes = newRecoveryCodes();
    expect(new Set(codes).size).toBe(10);
    for (const c of codes) expect(c).toMatch(/^[A-Z2-7]{4}-[A-Z2-7]{4}$/);
    expect(hashRecoveryCode(codes[0]!.toLowerCase().replace('-', ' '))).toBe(hashRecoveryCode(codes[0]!));
  });
});

describe('passwords', () => {
  it('verifies the right password and rejects others', async () => {
    const h = await hashPassword('correct horse battery');
    expect(h).toMatch(/^scrypt\$32768\$8\$3\$/);
    expect(await verifyPassword('correct horse battery', h)).toBe(true);
    expect(await verifyPassword('correct horse batterY', h)).toBe(false);
    expect(await verifyPassword('anything', 'garbage')).toBe(false);
  });

  it('salts every hash', async () => {
    expect(await hashPassword('same password here')).not.toBe(await hashPassword('same password here'));
  });

  it('explains weak passwords', () => {
    expect(passwordProblem('short')).toMatch(/at least 12/);
    expect(passwordProblem('aaaaaaaaaaaaaaaa')).toMatch(/mix/);
    expect(passwordProblem('x'.repeat(129))).toMatch(/at most 128/);
    expect(passwordProblem('a decent passphrase')).toBeNull();
  });
});

describe('tokens and sealed secrets', () => {
  it('makes 256-bit URL-safe tokens and hex SHA-256 hashes', () => {
    const t = randomToken();
    expect(t).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(sha256(t)).toMatch(/^[0-9a-f]{64}$/);
  });

  it('decrypts only with the same context', () => {
    const sealed = encryptSecret('JBSWY3DPEHPK3PXP', 'user-a');
    expect(decryptSecret(sealed, 'user-a')).toBe('JBSWY3DPEHPK3PXP');
    expect(() => decryptSecret(sealed, 'user-b')).toThrow();
    const tampered = sealed.slice(0, -2) + (sealed.endsWith('A') ? 'BB' : 'AA');
    expect(() => decryptSecret(tampered, 'user-a')).toThrow();
  });
});
