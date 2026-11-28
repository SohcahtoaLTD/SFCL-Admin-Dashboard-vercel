import { NextResponse, type NextRequest } from 'next/server';
import { buildContentSecurityPolicy, createNonce } from '@/config/csp';
import { enforceCloudflareAccess } from '@/lib/server/cloudflare-access-gate';

function contentSecurityPolicy(nonce: string): string {
  return buildContentSecurityPolicy({
    uploadOrigins: process.env.CSP_UPLOAD_ORIGINS,
    development: process.env.NODE_ENV === 'development',
    nonce,
  });
}

export async function proxy(request: NextRequest): Promise<Response> {
  const nonce = createNonce();
  const csp = contentSecurityPolicy(nonce);

  // Every request must have come through Cloudflare Access when the gate is configured.
  const denied = await enforceCloudflareAccess(request);
  if (denied) {
    denied.headers.set('Content-Security-Policy', csp);
    return denied;
  }

  // BFF routes keep their own stricter policy from next.config.ts.
  if (request.nextUrl.pathname.startsWith('/api/')) return NextResponse.next();

  // Next.js reads the nonce from the request's CSP header and adds it to its own scripts.
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('Content-Security-Policy', csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('Content-Security-Policy', csp);
  return response;
}

export const config = {
  // Everything except build assets, which hold no data.
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
