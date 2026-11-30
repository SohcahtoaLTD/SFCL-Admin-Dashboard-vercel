import 'server-only';

/**
 * Server-only helper providing Cloudflare Access service token headers
 * for backend API requests in protected environments (dev / staging).
 *
 * Environments whose API is not behind Cloudflare Access leave these variables
 * unset, so no headers are sent.
 */
export function getCloudflareAccessHeaders(): Record<string, string> {
  const clientId = process.env.CF_ACCESS_CLIENT_ID;
  const clientSecret = process.env.CF_ACCESS_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    return {};
  }

  return {
    'CF-Access-Client-Id': clientId,
    'CF-Access-Client-Secret': clientSecret,
  };
}
