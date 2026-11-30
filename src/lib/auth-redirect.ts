const DEFAULT_RETURN_PATH = '/home';

const protectedPaths = ['/home', '/dashboard', '/customers', '/investments', '/loans', '/settings'];

function isProtectedPathname(pathname: string): boolean {
  return protectedPaths.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

/** Returns a trusted protected-app path, falling back to Home. */
export function getSafeReturnPath(returnTo: string | null): string {
  if (!returnTo) return DEFAULT_RETURN_PATH;

  try {
    const url = new URL(returnTo, 'https://sohcahtoa.invalid');
    if (url.origin !== 'https://sohcahtoa.invalid' || !isProtectedPathname(url.pathname)) {
      return DEFAULT_RETURN_PATH;
    }

    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return DEFAULT_RETURN_PATH;
  }
}

export function isProtectedApplicationPath(pathname: string): boolean {
  return isProtectedPathname(pathname);
}
