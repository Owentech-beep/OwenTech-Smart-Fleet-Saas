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

/**
 * The "Back to vehicles" link on a detail page (blueprint §7). The list passes `from`, its own path
 * plus its filters; the detail page uses it only if the path is exactly `list` and nothing but a
 * query string follows. Anything else (another path, a hash, another site, an over-long value)
 * gives the plain list, so the parameter can't become an open redirect.
 */
export function safeListReturn(from: unknown, list: string): string {
  if (typeof from !== 'string' || from.length > 500) return list;
  if (from !== list && !from.startsWith(`${list}?`)) return list;
  if (/[\\#\u0000-\u001f\u007f]/.test(from)) return list;
  let url: URL;
  try {
    url = new URL(from, BASE);
  } catch {
    return list;
  }
  if (url.origin !== BASE || url.pathname !== list) return list;
  return `${list}${url.search === '?' ? '' : url.search}`;
}

/** A list's own path plus its current filters, to pass as `from` (empty values left out). */
export function listReturnPath(list: string, filters: Record<string, string | undefined>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) q.set(k, v);
  const s = q.toString();
  return s ? `${list}?${s}` : list;
}
