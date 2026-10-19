import type { NextConfig } from 'next';
const staticExport = process.env.NEXT_STATIC_EXPORT === '1';
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  devIndicators: false,
  turbopack: { root: process.env.ODYSSEY_BUILD_ROOT || process.cwd() },
  ...(staticExport ? {
    output: 'export',
    images: { loader: 'custom', loaderFile: './src/lib/static-image-loader.ts' },
  } : {}),
  ...(!staticExport && { async headers() {
    return [{ source: '/:path*', headers: [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
    ] }];
  } }),
};
export default config;
