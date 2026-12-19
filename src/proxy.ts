// Runs before each page request. Passes the requested path on to server components, so an expired
// session can return the person to the same page after sign-in. Always overwrites the header, so a
// client can't supply its own. No authentication decisions happen here: pages check the session.
import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set('x-sf-path', request.nextUrl.pathname + request.nextUrl.search);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|api/health).*)'],
};
