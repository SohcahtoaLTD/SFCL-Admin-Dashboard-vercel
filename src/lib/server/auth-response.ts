import 'server-only';

export type TokenPair = { accessToken: string; refreshToken: string };

type TokenLocation = { access_token?: unknown; refresh_token?: unknown };
type AuthenticationData = TokenLocation & { tokens?: TokenLocation; [key: string]: unknown };
type AuthenticationResponse = AuthenticationData & { data?: AuthenticationData };

export type LoginAuthenticationResult = {
  data: Record<string, unknown>;
  tokens: TokenPair;
  sessionKind: 'onboarding' | 'authenticated';
};

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function tokenPairFrom(location: TokenLocation | undefined): TokenPair | null {
  if (
    !location ||
    !isNonEmptyString(location.access_token) ||
    !isNonEmptyString(location.refresh_token)
  ) {
    return null;
  }
  return { accessToken: location.access_token, refreshToken: location.refresh_token };
}

/** Resolves a complete pair from one location without combining partial pairs. */
export function extractTokenPair(body: unknown): TokenPair | null {
  if (!body || typeof body !== 'object') return null;

  const queue: unknown[] = [body];
  const seen = new Set<unknown>();

  while (queue.length > 0) {
    const current = queue.pop();
    if (!current || typeof current !== 'object' || seen.has(current)) continue;
    seen.add(current);

    if (Array.isArray(current)) {
      queue.push(...current);
      continue;
    }

    const record = current as Record<string, unknown>;
    const pair = tokenPairFrom(record as TokenLocation);
    if (pair) return pair;

    for (const value of Object.values(record)) {
      if (value && typeof value === 'object') queue.push(value);
    }
  }

  return null;
}

/** Normalizes root/wrapped login responses and derives the shared session decision. */
export function extractLoginAuthenticationResult(body: unknown): LoginAuthenticationResult | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;

  const response = body as Record<string, unknown>;
  const tokens = extractTokenPair(body);
  if (!tokens) return null;

  const nestedData =
    response.data && typeof response.data === 'object' && !Array.isArray(response.data)
      ? (response.data as Record<string, unknown>)
      : response;

  const innerData =
    nestedData.data && typeof nestedData.data === 'object' && !Array.isArray(nestedData.data)
      ? (nestedData.data as Record<string, unknown>)
      : nestedData;

  const data =
    typeof innerData.access_token === 'string' || typeof innerData.refresh_token === 'string'
      ? innerData
      : nestedData;

  const onboardingFlag =
    typeof (data as Record<string, unknown>).is_onboarding_completed === 'boolean'
      ? (data as Record<string, unknown>).is_onboarding_completed
      : undefined;

  return {
    data: data as Record<string, unknown>,
    tokens,
    sessionKind:
      onboardingFlag === undefined ? 'authenticated' : onboardingFlag ? 'authenticated' : 'onboarding',
  };
}

/** Removes every known application-token shape before an auth response reaches the browser. */
export function sanitizeAuthenticationResponse(body: unknown): unknown {
  if (!body || typeof body !== 'object') return body;
  const response = { ...(body as AuthenticationResponse) };

  delete response.access_token;
  delete response.refresh_token;
  if (response.tokens && typeof response.tokens === 'object') {
    const tokens = { ...response.tokens };
    delete tokens.access_token;
    delete tokens.refresh_token;
    response.tokens = tokens;
  }
  if (response.user && typeof response.user === 'object' && !Array.isArray(response.user)) {
    const user = { ...(response.user as Record<string, unknown>) };
    delete user.refresh_token;
    response.user = user;
  }

  if (!response.data || typeof response.data !== 'object') return response;

  const data = { ...response.data };
  delete data.access_token;
  delete data.refresh_token;
  if (data.tokens && typeof data.tokens === 'object') {
    const tokens = { ...data.tokens };
    delete tokens.access_token;
    delete tokens.refresh_token;
    data.tokens = tokens;
  }
  response.data = data;
  return response;
}
