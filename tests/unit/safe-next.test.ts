// `?next=` must never leave the site: sign-in, verify and sign-out all redirect to it.
import { describe, expect, it } from 'vitest';
import { listReturnPath, safeListReturn, safeNext } from '@/server/auth/safe-next';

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
    for (const bad of [
      '/\t/evil.example',
      '/\n/evil.example',
      '/\r/evil.example',
      '/\u0000/x',
      '/\u007f/x',
    ]) {
      expect(safeNext(bad), JSON.stringify(bad)).toBe('/dashboard');
    }
  });

  it('keeps an encoded tab as a harmless path, never a host', () => {
    expect(safeNext('/%09/evil.example')).toBe('/%09/evil.example');
    expect(new URL(safeNext('/%09/evil.example'), 'https://app.example').host).toBe('app.example');
  });
});

describe('safeListReturn (the detail page’s back link)', () => {
  const list = '/fleet/vehicles';

  it('keeps the list with its filters', () => {
    expect(safeListReturn('/fleet/vehicles', list)).toBe(list);
    expect(safeListReturn('/fleet/vehicles?q=H07&archived=all', list)).toBe(
      '/fleet/vehicles?q=H07&archived=all',
    );
    expect(safeListReturn('/fleet/vehicles?', list)).toBe(list);
  });

  it('gives the plain list for anything else', () => {
    for (const bad of [
      undefined,
      42,
      '',
      '/fleet/trailers?q=1',
      '/fleet/vehiclesX',
      '/fleet/vehicles/abc',
      '/fleet/vehicles#x',
      '/fleet/vehicles?q=1#x',
      '//evil.example/fleet/vehicles',
      'https://evil.example/fleet/vehicles',
      '/fleet/vehicles?\t//evil',
      '/fleet/vehicles?q=\n',
      `/fleet/vehicles?q=${'x'.repeat(600)}`,
    ]) {
      expect(safeListReturn(bad, list)).toBe(list);
    }
  });

  it('builds the value a list passes, leaving out empty filters', () => {
    expect(listReturnPath(list, {})).toBe(list);
    expect(listReturnPath(list, { q: 'H07 x', availability: undefined, archived: 'all' })).toBe(
      '/fleet/vehicles?q=H07+x&archived=all',
    );
    expect(safeListReturn(listReturnPath(list, { q: 'a&b=c' }), list)).toBe('/fleet/vehicles?q=a%26b%3Dc');
  });
});
