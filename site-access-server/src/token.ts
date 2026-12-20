/**
 * Site password tokens: the password is checked in constant time and traded for an HMAC-signed token
 * (`<payload>.<sig>`, payload = base64url JSON `{ exp }`). The key depends on the secret AND the password (and username),
 * so changing the password signs everyone out.
 */
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const b64url = (buf: Buffer | string) => Buffer.from(buf).toString('base64url');
const sha256 = (s: string) => createHash('sha256').update(s, 'utf8').digest();

/** Constant-time string comparison (hashing first makes the lengths equal). Empty never matches. */
export function secretMatches(given: unknown, expected: string): boolean {
  if (typeof given !== 'string' || !given || !expected) return false;
  return timingSafeEqual(sha256(given), sha256(expected));
}

/** Username (when the site has one) and password, both always compared so timing says nothing about which was wrong. */
export function credentialsMatch(given: { username?: unknown; password?: unknown }, expected: { username: string; password: string }): boolean {
  const passOk = secretMatches(given.password, expected.password);
  if (!expected.username) return passOk;
  const userOk = secretMatches(typeof given.username === 'string' ? given.username.trim() : given.username, expected.username);
  return passOk && userOk;
}

/** What the token key is derived from: the password, or username + password when the site has a username. */
export const accessIdentity = (username: string, password: string) => (username ? `${username}\n${password}` : password);

/**
 * The token key as a hex STRING. A CDN edge function (CloudFront Functions) can only be given its key as a string, so
 * both sides sign with these hex characters as UTF-8 bytes, never the raw digest.
 */
export function accessKeyHex(secret: string, identity: string): string {
  return createHmac('sha256', secret).update(`site-access:${identity}`).digest('hex');
}

const sign = (keyHex: string, payload: string) => createHmac('sha256', Buffer.from(keyHex, 'utf8')).update(payload).digest();

/**
 * `pv`: a fingerprint of the password in force (passwordVersion), so changing SITE_PASSWORD signs everyone out while
 * the signing key itself stays the same (a CDN edge function keeps working).
 */
export function issueToken(keyHex: string, now: number, ttlMs: number, pv?: string): { token: string; expiresAt: number } {
  const expiresAt = now + ttlMs;
  const payload = b64url(JSON.stringify(pv ? { exp: expiresAt, iat: now, pv } : { exp: expiresAt, iat: now }));
  return { token: `${payload}.${b64url(sign(keyHex, payload))}`, expiresAt };
}

/**
 * `revokedBefore` (ms): tokens issued before it are refused (sign everyone out); tokens without `iat` count as issued
 * at 0. `pv`: when given, the token must carry the same password fingerprint.
 */
export function verifyToken(token: unknown, keyHex: string, now: number, revokedBefore = 0, pv?: string): boolean {
  if (typeof token !== 'string' || token.length > 512) return false;
  const [payload, sig, extra] = token.split('.');
  if (!payload || !sig || extra !== undefined) return false;
  const expected = sign(keyHex, payload);
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return false;
  try {
    const { exp, iat, pv: tokenPv } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof exp !== 'number' || exp <= now) return false;
    if (pv !== undefined && tokenPv !== pv) return false;
    return !revokedBefore || (typeof iat === 'number' && iat >= revokedBefore);
  } catch {
    return false;
  }
}

/** Short fingerprint of a password (and username) under the secret: goes in tokens as `pv`. Reveals nothing usable. */
export function passwordVersion(secret: string, identity: string): string {
  return createHmac('sha256', secret).update(`site-access-pv:${identity}`).digest('base64url').slice(0, 16);
}

/** The one signing key of an app's stage. Stable: password changes revoke tokens through `pv` / revokedBefore instead. */
export const siteKeyHex = (secret: string, app: string, stage: string) => accessKeyHex(secret, `site:${app}:${stage}`);

/**
 * A signing secret derived from secrets the app already has (admin key, database URL, Firebase service account), for
 * apps that don't set SITE_ACCESS_SECRET yet. Empty when none is set. Never the password. Rotating any of them signs
 * everyone out, nothing worse. Prefer a dedicated SITE_ACCESS_SECRET.
 */
export function deriveSigningSecret(...candidates: (string | undefined | null)[]): string {
  const parts = candidates.map((c) => (c ?? '').trim()).filter(Boolean);
  if (!parts.length) return '';
  return createHash('sha256').update(`iris-site-access-derived\n${parts.join('\n')}`, 'utf8').digest('base64url');
}
