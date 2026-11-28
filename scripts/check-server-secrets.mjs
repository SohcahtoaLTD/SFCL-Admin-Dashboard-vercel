#!/usr/bin/env node
/**
 * Keeps server secrets (the API request-signing key, the session cookie
 * secret, the Cloudflare Access service-token secret) out of browser code.
 *
 *   node scripts/check-server-secrets.mjs          source checks (before build)
 *   node scripts/check-server-secrets.mjs --built  scans the built browser files
 *
 * Source checks:
 *   - every file that reads a server secret starts with `import 'server-only'`,
 *     so importing it from a client component fails the build;
 *   - no `NEXT_PUBLIC_` variable is named like a secret (Next.js copies every
 *     NEXT_PUBLIC_ value into the browser bundle).
 * Built check: CI builds with a throwaway SFCL_API_SIGNING_KEY; that value, and
 * the signing code itself, must not appear anywhere in `.next/static` (the files
 * browsers download). Prints file names only, never values.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const ROOT = process.cwd();
const SERVER_SECRETS = ['SFCL_API_SIGNING_KEY', 'SESSION_COOKIE_SECRET', 'CF_ACCESS_CLIENT_SECRET'];
const SECRET_LIKE_PUBLIC = /NEXT_PUBLIC_[A-Z0-9_]*(?:SECRET|SIGNING|PRIVATE|PASSWORD)[A-Z0-9_]*/g;
const SOURCE_EXT = /\.(?:[cm]?[jt]sx?)$/;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === '.git' || name === '.next') continue;
    const path = join(dir, name);
    const st = statSync(path);
    if (st.isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

const failures = [];

function checkSource() {
  const files = [
    ...walk(join(ROOT, 'src')).filter((f) => SOURCE_EXT.test(f) && !/\.test\.[jt]sx?$/.test(f)),
    join(ROOT, 'next.config.ts'),
  ];
  for (const file of files) {
    const text = readFileSync(file, 'utf8');
    const rel = relative(ROOT, file);
    if (SERVER_SECRETS.some((name) => text.includes(name))) {
      const first = text.split('\n').find((l) => l.trim() && !l.trim().startsWith('//'));
      if (!/^import ['"]server-only['"];?\s*$/.test(first?.trim() ?? '')) {
        failures.push(`${rel}: reads a server secret but does not start with import 'server-only'`);
      }
    }
  }
  for (const file of [...files, ...walk(ROOT).filter((f) => /\/\.env[^/]*$/.test(f))]) {
    const names = readFileSync(file, 'utf8').match(SECRET_LIKE_PUBLIC);
    if (names) {
      failures.push(
        `${relative(ROOT, file)}: public (browser) variable named like a secret: ${[...new Set(names)].join(', ')}`,
      );
    }
  }
}

function checkBuilt() {
  const staticDir = join(ROOT, '.next', 'static');
  const sentinel = process.env.SFCL_API_SIGNING_KEY?.trim();
  if (!sentinel || sentinel.length < 32) {
    failures.push(
      '--built needs the throwaway SFCL_API_SIGNING_KEY the build ran with (32+ chars)',
    );
    return;
  }
  const needles = [
    [sentinel, 'the signing key'],
    ['SFCL-HMAC-SHA256', 'the request-signing code'],
  ];
  let scanned = 0;
  for (const file of walk(staticDir)) {
    const text = readFileSync(file, 'latin1');
    scanned += 1;
    for (const [needle, label] of needles) {
      if (text.includes(needle)) failures.push(`${relative(ROOT, file)}: contains ${label}`);
    }
  }
  if (scanned === 0) failures.push('.next/static is empty: run the build first');
}

if (process.argv.includes('--built')) checkBuilt();
else checkSource();

if (failures.length) {
  console.error('Server secret check FAILED:');
  for (const f of failures) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(
  `Server secret check passed (${process.argv.includes('--built') ? 'built files' : 'source'}).`,
);
