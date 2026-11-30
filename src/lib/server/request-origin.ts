import 'server-only';
import { headers } from 'next/headers';
import { BlockList, isIP } from 'node:net';

/**
 * Session cookies are `SameSite=Lax`, so a top-level navigation from another
 * site still carries them. Every cookie-authenticated BFF route must reject
 * requests a browser reports as initiated elsewhere.
 *
 * `Sec-Fetch-Site` is authoritative when present (`none` is a user-typed URL).
 * Older browsers fall back to `Origin`. A request with neither header is not a
 * browser-initiated cross-site request and so cannot ride a victim's cookies.
 */
export function isCrossSiteRequest(request: Request): boolean {
  const site = request.headers.get('sec-fetch-site');
  if (site) return site !== 'same-origin' && site !== 'none';

  const origin = request.headers.get('origin');
  if (!origin) return false;

  // Chained proxies append to `x-forwarded-host`; the first entry is the client-facing host.
  const host =
    request.headers.get('x-forwarded-host')?.split(',')[0]?.trim() || request.headers.get('host');
  try {
    return new URL(origin).host !== (host ?? new URL(request.url).host);
  } catch {
    return true;
  }
}

export function crossSiteRequestResponse(): Response {
  return Response.json(
    {
      success: false,
      error: { message: 'Cross-site requests are not allowed' },
      meta: { statusCode: 403 },
    },
    { status: 403 },
  );
}

/** Carries the visitor's IP to `backendFetch`, which signs it. */
export const CLIENT_IP_HEADER = 'X-SFCL-Client-Ip';

/**
 * Cloudflare's published edge ranges (https://www.cloudflare.com/ips/). When a
 * request reaches this server from one of them, Cloudflare proxied it and its
 * `CF-Connecting-IP` names the visitor. From anywhere else that header is just
 * text the caller chose, so it is ignored.
 */
const CLOUDFLARE_RANGES: ReadonlyArray<[string, number, 'ipv4' | 'ipv6']> = [
  ['173.245.48.0', 20, 'ipv4'],
  ['103.21.244.0', 22, 'ipv4'],
  ['103.22.200.0', 22, 'ipv4'],
  ['103.31.4.0', 22, 'ipv4'],
  ['141.101.64.0', 18, 'ipv4'],
  ['108.162.192.0', 18, 'ipv4'],
  ['190.93.240.0', 20, 'ipv4'],
  ['188.114.96.0', 20, 'ipv4'],
  ['197.234.240.0', 22, 'ipv4'],
  ['198.41.128.0', 17, 'ipv4'],
  ['162.158.0.0', 15, 'ipv4'],
  ['104.16.0.0', 13, 'ipv4'],
  ['104.24.0.0', 14, 'ipv4'],
  ['172.64.0.0', 13, 'ipv4'],
  ['131.0.72.0', 22, 'ipv4'],
  ['2400:cb00::', 32, 'ipv6'],
  ['2606:4700::', 32, 'ipv6'],
  ['2803:f800::', 32, 'ipv6'],
  ['2405:b500::', 32, 'ipv6'],
  ['2405:8100::', 32, 'ipv6'],
  ['2a06:98c0::', 29, 'ipv6'],
  ['2c0f:f248::', 32, 'ipv6'],
];

const cloudflareEdges = (() => {
  const list = new BlockList();
  for (const [address, prefix, family] of CLOUDFLARE_RANGES)
    list.addSubnet(address, prefix, family);
  return list;
})();

function parseIp(value: string | null | undefined): { ip: string; family: 'ipv4' | 'ipv6' } | null {
  const raw = value?.split(',')[0]?.trim() ?? '';
  const ip = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(raw)?.[1] ?? raw;
  const version = isIP(ip);
  if (!version) return null;
  return { ip, family: version === 6 ? 'ipv6' : 'ipv4' };
}

/**
 * The visitor's IP. Vercel sets `X-Real-IP` / `X-Forwarded-For` itself and does
 * not keep a value the caller sent, so that address is the peer that connected
 * to Vercel. If that peer is a Cloudflare edge, the visitor is behind it.
 */
export function clientIp(request: Request): string | null {
  return clientIpFromHeaders(request.headers);
}

export function clientIpFromHeaders(requestHeaders: Headers): string | null {
  const peer =
    parseIp(requestHeaders.get('x-real-ip')) ?? parseIp(requestHeaders.get('x-forwarded-for'));
  if (!peer) return null;
  if (cloudflareEdges.check(peer.ip, peer.family)) {
    return parseIp(requestHeaders.get('cf-connecting-ip'))?.ip ?? null;
  }
  return peer.ip;
}

/**
 * The visitor's IP for the request being handled, for calls made while rendering a page or
 * from a server action (token refresh, logout, every server-rendered API read). Outside a
 * request, such as at build time, there is no visitor, so this returns null.
 */
export async function currentRequestClientIp(): Promise<string | null> {
  try {
    return clientIpFromHeaders(await headers());
  } catch {
    return null;
  }
}

/**
 * BFF calls reach the backend from this server's address, so per-IP rate limits
 * would otherwise see one client for every user. Pass the visitor's IP on;
 * `backendFetch` covers it with the request signature, which is the only reason
 * the gateway believes it.
 */
export function clientAddressHeaders(request: Request): Record<string, string> {
  const ip = clientIp(request);
  return ip ? { [CLIENT_IP_HEADER]: ip } : {};
}
