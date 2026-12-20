// `?next=` must never leave the site: sign-in, verify and sign-out all redirect to it.
import { describe, expect, it } from 'vitest';
import { safeNext } from '@/server/auth/safe-next';

describe('safeNext', () => {
  it('keeps same-site paths, with their query and hash', () => {
    expect(safeNext('/dashboard')).toBe('/dashboard');
    expect(safeNext('/fleet/vehicles?status=active#top')).toBe('/fleet/vehicles?status=active#top');
    expect(safeNext('/invite/0b6e.AbC-_x')).toBe('/invite/0b6e.AbC-_x');
    expect(safeNext('/invite/0b6e%2EAbC')).toBe('/invite/0b6e%2EAbC');
  });

  it('falls back for anything that is not a local path', () => {
    for (const bad of [undefined, null, 42, '', 'dashboard', 'https://evil.example', 'javascript:alert(1)']) {
      expect(safeNext(bad)).toBe('/dashboard');
    }
    expect(safeNext('https://evil.example', '/sign-in')).toBe('/sign-in');
  });

  it('refuses scheme-relative and backslash tricks', () => {
    for (const bad of ['//evil.example', '/\\evil.example', '\\\\evil.example', '/\\/evil.example']) {
      expect(safeNext(bad), JSON.stringify(bad)).toBe('/dashboard');
    }
  });

  it('refuses tabs, newlines and other control characters, which browsers strip', () => {
    for (const bad of ['/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\u0000/x', '/\u007f/x']) {
      expect(safeNext(bad), JSON.stringify(bad)).toBe('/dashboard');
    }
  });

  it('keeps an encoded tab as a harmless path, never a host', () => {
    expect(safeNext('/%09/evil.example')).toBe('/%09/evil.example');
    expect(new URL(safeNext('/%09/evil.example'), 'https://app.example').host).toBe('app.example');
  });
});
