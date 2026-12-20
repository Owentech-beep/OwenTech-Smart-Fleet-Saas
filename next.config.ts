import type { NextConfig } from 'next';

const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(self), geolocation=(self), microphone=()' },
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // The worker and tests run outside Next; keep these packages out of the server bundle.
  serverExternalPackages: ['pg', 'pg-boss'],
  experimental: {
    serverActions: {
      // Document scans are up to 10 MB (src/domain/files.ts), plus multipart overhead. Also covers a
      // full 1 MB CSV import, which is sent again with the confirmation.
      bodySizeLimit: '11mb',
    },
  },
  async headers() {
    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
