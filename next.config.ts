import type { NextConfig } from 'next';
import { buildContentSecurityPolicy } from './src/config/csp';

// Pages get their Content-Security-Policy from src/proxy.ts, with a fresh nonce
// per request. Building it once here makes a malformed CSP_UPLOAD_ORIGINS fail
// the build instead of every request.
buildContentSecurityPolicy({
  uploadOrigins: process.env.CSP_UPLOAD_ORIGINS,
  development: process.env.NODE_ENV === 'development',
});

/**
 * Baseline response hardening. `Cross-Origin-Opener-Policy` is
 * `same-origin-allow-popups`: other sites' windows lose any handle on this one,
 * while documents the dashboard opens in a new tab still load.
 * `Cross-Origin-Resource-Policy` stops other sites embedding the app's files.
 * `Cross-Origin-Embedder-Policy` is not set: it would block S3 document
 * previews, which do not opt in.
 */
const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), payment=(), usb=(), geolocation=()',
  },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin-allow-popups' },
  { key: 'Cross-Origin-Resource-Policy', value: 'same-origin' },
  // Admin pages are never meant to be found by search engines.
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

/**
 * BFF responses carry private customer data and are never documents. Keep them
 * out of every cache, and render them inert if a backend ever returns HTML or
 * SVG. Listed after `securityHeaders` so this CSP replaces the page policy.
 */
const apiHeaders = [
  { key: 'Cache-Control', value: 'private, no-store, max-age=0' },
  {
    key: 'Content-Security-Policy',
    value:
      "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; sandbox",
  },
];

/**
 * Files in `public/` are not content-hashed and otherwise revalidate on every
 * use. `private` keeps them out of shared caches in front of the access gate.
 */
const publicAssetHeaders = [
  { key: 'Cache-Control', value: 'private, max-age=3600, stale-while-revalidate=86400' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      { source: '/api/:path*', headers: apiHeaders },
      { source: '/:file([^/]+\\.(?:svg|lottie))', headers: publicAssetHeaders },
    ];
  },
};

export default nextConfig;
