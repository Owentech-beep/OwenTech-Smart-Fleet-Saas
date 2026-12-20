import { getDocumentFile } from '@/server/data';
import { requestMeta, tenantForAction } from '@/server/auth/session';
import { NotFoundError } from '@/server/errors';

// Download a document's scan. Permission checks are in the data layer; anything the person may
// not see, or that belongs to another company, is a plain 404.
export const dynamic = 'force-dynamic';

const notFound = () => new Response('Not found', { status: 404, headers: { 'Cache-Control': 'no-store' } });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const t = await tenantForAction();
  if (!t) return new Response('Sign in first', { status: 401, headers: { 'Cache-Control': 'no-store' } });
  const { id } = await params;
  try {
    const file = await getDocumentFile(t.ctx, id, await requestMeta());
    const ascii = file.fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
    return new Response(Buffer.from(file.bytes), {
      headers: {
        'Content-Type': file.contentType,
        'Content-Length': String(file.bytes.length),
        // Always a download: never shown or run as a page of this site.
        'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
        'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
        'X-Content-Type-Options': 'nosniff',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (e) {
    if (e instanceof NotFoundError) return notFound();
    throw e;
  }
}
