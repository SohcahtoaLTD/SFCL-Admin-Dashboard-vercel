import 'server-only';

/** Credentials, OTPs and profile fields are small; nothing public needs more. */
export const MAX_PUBLIC_JSON_BODY_BYTES = 64 * 1024;

/**
 * Reads the request body up to `limit` bytes, or returns null when it is
 * larger. A declared `Content-Length` is rejected before any byte is read;
 * chunked bodies are cut off as soon as they exceed the limit.
 */
export async function readBodyWithLimit(
  request: Request,
  limit: number,
): Promise<ArrayBuffer | null> {
  const declared = Number(request.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return new ArrayBuffer(0);

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes.buffer;
}

/** Text form of `readBodyWithLimit` for the small JSON bodies of public routes. */
export async function readTextBodyWithLimit(
  request: Request,
  limit: number = MAX_PUBLIC_JSON_BODY_BYTES,
): Promise<string | null> {
  const bytes = await readBodyWithLimit(request, limit);
  return bytes ? new TextDecoder().decode(bytes) : null;
}

export function payloadTooLargeResponse(): Response {
  return Response.json(
    { success: false, error: { message: 'The request is too large.' }, meta: { statusCode: 413 } },
    { status: 413 },
  );
}
