import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getCloudflareAccessHeaders } from './cloudflare-access';

describe('getCloudflareAccessHeaders', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.CF_ACCESS_CLIENT_ID;
    delete process.env.CF_ACCESS_CLIENT_SECRET;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  it('returns empty headers when variables are unset', () => {
    expect(getCloudflareAccessHeaders()).toEqual({});
  });

  it('returns empty headers when only client id is set', () => {
    process.env.CF_ACCESS_CLIENT_ID = 'test-client-id';
    expect(getCloudflareAccessHeaders()).toEqual({});
  });

  it('returns empty headers when only client secret is set', () => {
    process.env.CF_ACCESS_CLIENT_SECRET = 'test-client-secret';
    expect(getCloudflareAccessHeaders()).toEqual({});
  });

  it('returns Cloudflare Access headers when both variables are set', () => {
    process.env.CF_ACCESS_CLIENT_ID = 'test-client-id';
    process.env.CF_ACCESS_CLIENT_SECRET = 'test-client-secret';

    expect(getCloudflareAccessHeaders()).toEqual({
      'CF-Access-Client-Id': 'test-client-id',
      'CF-Access-Client-Secret': 'test-client-secret',
    });
  });
});
