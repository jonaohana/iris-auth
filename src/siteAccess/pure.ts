/**
 * Site password (client), the pure half: which requests carry the token, whether a stored token is still worth trying,
 * and what an API answer means. The server (`@iris/site-access-server`) is the authority; nothing here is a security check.
 */
export const SITE_ACCESS_HEADER = 'x-site-access';
export const SITE_ACCESS_QUERY = 'sa';
export const SITE_LOCKED_ERROR = 'site_locked';
export const DEFAULT_BASE_PATH = '/api/site-access';

export function originOf(url: string): string | null {
  const m = /^(https?:\/\/[^/?#]+)/i.exec(url.trim());
  return m ? m[1].toLowerCase() : null;
}

/** Requests to the API's origin get the token; anything else (CDNs, Firebase, video hosts) never sees it. */
export function isApiRequest(url: string, apiUrl: string): boolean {
  const api = originOf(apiUrl);
  return !!api && originOf(url) === api;
}

export function isSiteAccessEndpoint(url: string, basePath = DEFAULT_BASE_PATH): boolean {
  const esc = basePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`${esc}(/|\\?|$)`).test(url);
}

/** Expiry (ms) written in the token payload, or null when it is not one of ours. Not a signature check. */
export function tokenExpiry(token: string | null | undefined, decode: (b64: string) => string): number | null {
  if (!token) return null;
  const [payload, sig, extra] = token.split('.');
  if (!payload || !sig || extra !== undefined) return null;
  try {
    const b64 = payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (payload.length % 4)) % 4);
    const exp = JSON.parse(decode(b64))?.exp;
    return typeof exp === 'number' ? exp : null;
  } catch {
    return null;
  }
}

export const isTokenFresh = (token: string | null | undefined, now: number, decode: (b64: string) => string) => {
  const exp = tokenExpiry(token, decode);
  return exp !== null && exp > now;
};

export function isSiteLockedBody(status: number, body: unknown): boolean {
  return status === 401 && !!body && typeof body === 'object' && (body as { error?: unknown }).error === SITE_LOCKED_ERROR;
}

/** The URL with `sa=<token>` (replacing any older one): for a WebSocket or a media file, which can't send headers. */
export function withTokenParam(url: string, token: string | null): string {
  const [base, hash = ''] = url.split('#');
  const [path, query = ''] = base.split('?');
  const params = query.split('&').filter((p) => p && !p.startsWith(`${SITE_ACCESS_QUERY}=`));
  if (token) params.push(`${SITE_ACCESS_QUERY}=${encodeURIComponent(token)}`);
  return `${path}${params.length ? `?${params.join('&')}` : ''}${hash ? `#${hash}` : ''}`;
}

export type UnlockResult =
  | { ok: true; token: string; expiresAt: number }
  | { ok: true; token: null }
  | { ok: false; reason: 'wrong' }
  | { ok: false; reason: 'rate'; retryAfter: number }
  | { ok: false; reason: 'network' };

/** Map the POST unlock answer to what the splash shows. */
export function readUnlockResponse(status: number, body: any): UnlockResult {
  if (status === 200 && body && typeof body.token === 'string') return { ok: true, token: body.token, expiresAt: Number(body.expiresAt) };
  if (status === 200 && body?.required === false) return { ok: true, token: null };
  if (status === 401) return { ok: false, reason: 'wrong' };
  if (status === 429) return { ok: false, reason: 'rate', retryAfter: Math.max(1, Number(body?.retryAfter) || 60) };
  return { ok: false, reason: 'network' };
}

export function unlockErrorMessage(result: UnlockResult, appName = 'the site'): string | null {
  if (!('reason' in result)) return null;
  if (result.reason === 'wrong') return 'That password is not right. Try again.';
  if (result.reason === 'rate' && 'retryAfter' in result) {
    const mins = Math.ceil(result.retryAfter / 60);
    return `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`;
  }
  return `We couldn't reach ${appName}. Check your connection and try again.`;
}
