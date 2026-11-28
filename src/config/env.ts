import { z } from 'zod';

export const envSchema = z.object({
  NEXT_PUBLIC_API_URL: z.url().optional(),
});

/** Returns the configured public API origin for browser-originated requests. */
export function getPublicApiUrl(): string {
  const value = envSchema.parse({
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
  }).NEXT_PUBLIC_API_URL;

  if (!value) {
    throw new Error('NEXT_PUBLIC_API_URL is not configured');
  }

  return value;
}
