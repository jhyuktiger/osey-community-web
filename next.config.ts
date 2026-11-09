import type { NextConfig } from 'next';
import path from 'node:path';
const staticExport = process.env.NEXT_STATIC_EXPORT === '1';
const turbopack: NonNullable<NextConfig['turbopack']> = {
  root: process.env.ODYSSEY_BUILD_ROOT || process.cwd(),
};
if (staticExport) turbopack.rules = {
  '**/segment-cache/fetch.js': {
    condition: { all: ['browser', 'production', { path: /node_modules\/next\/dist\/(?:esm\/)?client\/components\/segment-cache\/fetch\.js$/ }] },
    loaders: [path.join(process.cwd(), 'src/i18n/next-router-fetch-loader.cjs')],
    as: '*.js',
  },
};
const config: NextConfig = {
  poweredByHeader: false,
  experimental: { globalNotFound: true },
  devIndicators: false,
  turbopack,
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
