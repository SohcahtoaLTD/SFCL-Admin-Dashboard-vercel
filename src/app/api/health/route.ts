import { getPublicApiUrl } from '@/config/env';
import { backendFetch } from '@/lib/server/backend-fetch';

/**
 * Answers the browser's connectivity check (`src/lib/network-status.ts`).
 * When configured, verifies that the service can reach its upstream backend.
 * In local development, loopback requests to localhost succeed even when the machine
 * is disconnected from Wi-Fi/internet; checking the backend guarantees that
 * offline simulations or loss of internet are detected accurately.
 */
export async function GET() {
  try {
    let backendUrl: string | undefined;
    try {
      backendUrl = getPublicApiUrl();
    } catch {
      // In minimal test setups where NEXT_PUBLIC_API_URL is omitted.
    }

    if (backendUrl) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3_000);

      try {
        await backendFetch(new URL(backendUrl), {
          method: 'HEAD',
          signal: controller.signal,
          cache: 'no-store',
        });
      } finally {
        clearTimeout(timeout);
      }
    }

    return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return Response.json(
      { ok: false, error: 'Service unreachable' },
      { status: 503, headers: { 'Cache-Control': 'no-store' } },
    );
  }
}
