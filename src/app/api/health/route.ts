import { checkDatabase } from '@/server/data';

// Used by the host's health check. Reports up or down only: no versions, hosts or error details.
export const dynamic = 'force-dynamic';

export async function GET() {
  const database = await checkDatabase();
  return Response.json(
    { status: database ? 'ok' : 'unavailable', database: database ? 'ok' : 'unavailable' },
    { status: database ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  );
}
