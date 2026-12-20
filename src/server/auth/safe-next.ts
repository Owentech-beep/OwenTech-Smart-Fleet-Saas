// The `?next=` check: only a path on this site, so a link can't send someone elsewhere after
// signing in or out. Pure, so it is unit-tested without a request.

const BASE = 'http://smartfleet.invalid';

/**
 * Return `next` as a same-site path (path, query and hash), or `fallback`.
 *
 * Browsers drop tabs and newlines when they parse a URL, so `/\t/evil.example` would become
 * `//evil.example`, another site. Control characters and backslashes are refused outright. Then
 * the value is resolved against a placeholder origin, and anything that leaves that origin
 * (`//host`, `/\host`) is refused too.
 */
export function safeNext(next: unknown, fallback = '/dashboard'): string {
  if (typeof next !== 'string' || !next.startsWith('/') || next.startsWith('//')) return fallback;
  if (/[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
