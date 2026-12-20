/** Who must show the token: which paths are open, which callers are gated, and the caller's real IP. */

export const SITE_ACCESS_HEADER = 'x-site-access';
export const SITE_ACCESS_QUERY = 'sa';
export const SITE_LOCKED_ERROR = 'site_locked';
export const DEFAULT_BASE_PATH = '/api/site-access';

/**
 * Paths that never need the token: the gate's own endpoints, `/`, and health checks, plus the app's `extra` list
 * (server-to-server webhooks). An entry ending in `/` or `*` is a prefix (`/api/hooks/*`), anything else is exact.
 */
export function isExemptPath(path: string, basePath = DEFAULT_BASE_PATH, extra: readonly string[] = []): boolean {
  if (path === '/' || path === '/health' || path.startsWith('/health/') || path === '/api/health' || path.startsWith('/api/health/')) return true;
  if (path === basePath || path.startsWith(`${basePath}/`)) return true;
  return extra.some((e) => (e.endsWith('*') ? path.startsWith(e.slice(0, -1)) : e.endsWith('/') ? path.startsWith(e) : path === e));
}

export type AccessDecision = 'allow' | 'deny';

/**
 * strict (the default): every request needs the token: browsers, native apps, curl, scripts.
 * Not strict: only browser calls (they carry an Origin header) are gated, so a plain curl gets through. Only use it
 * when something that can't send the token must reach the API and can't be listed in `exemptPaths`.
 */
export function decideAccess(req: {
  enabled: boolean; method: string; path: string; origin: string | undefined; tokenValid: boolean; strict: boolean;
  basePath?: string; exemptPaths?: readonly string[];
}): AccessDecision {
  if (!req.enabled) return 'allow';
  if (req.method === 'OPTIONS') return 'allow';
  if (isExemptPath(req.path, req.basePath, req.exemptPaths)) return 'allow';
  if (!req.origin && !req.strict) return 'allow';
  return req.tokenValid ? 'allow' : 'deny';
}

/**
 * The visitor's IP from X-Forwarded-For, the way Express's `trust proxy = trustedHops` reads it: with N proxies in front
 * (ALB = 1, CloudFront → ALB = 2) the client is N entries in from the right. Anything further left was written by the
 * client and can be forged. 0 trusts no proxy: the socket's own address.
 */
export function clientIp(xff: string | undefined, remoteAddress: string | undefined, trustedHops: number): string {
  const hops = (xff ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (trustedHops <= 0 || !hops.length) return remoteAddress || 'unknown';
  return hops[Math.max(0, hops.length - trustedHops)];
}
