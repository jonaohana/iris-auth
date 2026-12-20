/**
 * Break-glass (emergency) admin login: a way in that works with Firebase completely down.
 *
 * The accounts live only in the API's environment, never in Firestore or the database:
 *   BREAK_GLASS_ACCOUNTS="jona@jonaohana.com|scrypt$16384$8$1$<salt>$<hash>|<TOTP base32>"   (several: separate with ;)
 * Make an entry with `node site-access-server/scripts/break-glass-entry.mjs <email>` (asks the password, prints the
 * entry and an authenticator QR link). A login needs all three: a listed email, its password, and the current 6-digit
 * code from the authenticator app. Then the API hands out a short-lived signed session (default 30 minutes).
 *
 * Defences: scrypt password hash, TOTP with replay protection, tight per-IP / per-email / global attempt limits, the
 * same work done for an unknown email (timing says nothing), one generic error, and every attempt logged.
 * The hidden tap on the login screen only keeps the form out of sight; all of the security is here.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { verifySitePassword } from './password.js';
import { createMemoryAttemptStore, type AttemptLimits, type AttemptStore } from './attempts.js';
import { clientIp } from './policy.js';
import type { SiteRequest, SiteResponse } from './createSiteAccess.js';

export const BREAK_GLASS_PREFIX = 'bg1.';
export const BREAK_GLASS_ERROR = 'Emergency sign-in failed';

export interface BreakGlassAccount { email: string; passwordHash: string; totpSecret: string }

/** Parses BREAK_GLASS_ACCOUNTS. Malformed entries are skipped (and reported through `onBad`), never half-trusted. */
export function parseBreakGlassAccounts(raw: string | undefined, onBad?: (entry: string) => void): BreakGlassAccount[] {
  if (!raw || !raw.trim()) return [];
  const out: BreakGlassAccount[] = [];
  for (const entry of raw.split(/[;\n]/).map((s) => s.trim()).filter(Boolean)) {
    const [email, passwordHash, totpSecret, extra] = entry.split('|').map((s) => s.trim());
    const key = totpSecret ? base32Decode(totpSecret) : null;
    if (extra !== undefined || !email || !/^[^\s@]+@[^\s@]+$/.test(email) || !passwordHash?.startsWith('scrypt$') || !key || key.length < 10) {
      onBad?.(email && email.includes('@') ? email : '(unreadable entry)');
      continue;
    }
    out.push({ email: email.toLowerCase(), passwordHash, totpSecret: totpSecret.toUpperCase().replace(/=+$/, '') });
  }
  return out;
}

// ── TOTP (RFC 6238: SHA-1, 6 digits, 30 s), what every authenticator app speaks ─────────────────────────────────

const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function base32Decode(s: string): Buffer | null {
  const clean = s.toUpperCase().replace(/[\s=]/g, '');
  if (!clean || /[^A-Z2-7]/.test(clean)) return null;
  let bits = 0, value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    value = (value << 5) | B32.indexOf(ch);
    bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 0xff); bits -= 8; }
  }
  return Buffer.from(out);
}

export function base32Encode(buf: Buffer): string {
  let bits = 0, value = 0, out = '';
  for (const byte of buf) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) { out += B32[(value >>> (bits - 5)) & 31]; bits -= 5; }
  }
  if (bits > 0) out += B32[(value << (5 - bits)) & 31];
  return out;
}

export function totpAt(secretBase32: string, counter: number): string {
  const key = base32Decode(secretBase32);
  if (!key) return '';
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const h = createHmac('sha1', key).update(msg).digest();
  const o = h[h.length - 1] & 0xf;
  const code = ((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  return String(code % 1_000_000).padStart(6, '0');
}

/** The matching time step (current ±1, for clock drift), or null. Compares every candidate in constant time. */
export function totpMatch(secretBase32: string, given: unknown, now: number): number | null {
  if (typeof given !== 'string') return null;
  const code = given.replace(/\s/g, '');
  if (!/^\d{6}$/.test(code)) return null;
  const step = Math.floor(now / 30_000);
  let hit: number | null = null;
  for (const c of [step - 1, step, step + 1]) {
    const want = totpAt(secretBase32, c);
    if (want && timingSafeEqual(Buffer.from(want), Buffer.from(code)) && hit === null) hit = c;
  }
  return hit;
}

// ── Session tokens: bg1.<payload>.<sig>, HMAC-SHA256 under the app's secret ──────────────────────────────────────

export interface BreakGlassSession { email: string; iat: number; exp: number; app: string; stage: string; jti: string }

const sessionKey = (secret: string, app: string, stage: string) =>
  createHmac('sha256', secret).update(`break-glass:${app}:${stage}`).digest();

export function issueBreakGlassToken(secret: string, s: BreakGlassSession): string {
  const payload = Buffer.from(JSON.stringify(s)).toString('base64url');
  const sig = createHmac('sha256', sessionKey(secret, s.app, s.stage)).update(payload).digest('base64url');
  return `${BREAK_GLASS_PREFIX}${payload}.${sig}`;
}

export function verifyBreakGlassToken(
  token: unknown, secret: string, app: string, stage: string, now: number, revokedBefore = 0,
): BreakGlassSession | null {
  if (typeof token !== 'string' || !token.startsWith(BREAK_GLASS_PREFIX) || token.length > 1024 || !secret) return null;
  const [payload, sig, extra] = token.slice(BREAK_GLASS_PREFIX.length).split('.');
  if (!payload || !sig || extra !== undefined) return null;
  const expected = createHmac('sha256', sessionKey(secret, app, stage)).update(payload).digest();
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  try {
    const s = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as BreakGlassSession;
    if (typeof s.email !== 'string' || typeof s.exp !== 'number' || typeof s.iat !== 'number') return null;
    if (s.app !== app || s.stage !== stage || s.exp <= now || s.iat < revokedBefore) return null;
    return s;
  } catch {
    return null;
  }
}

// ── The login handler ─────────────────────────────────────────────────────────────────────────────────────────────

export interface BreakGlassOptions {
  app: string;
  stage: string;
  /** BREAK_GLASS_ACCOUNTS (raw env string) or parsed accounts. Empty = the feature is off (the route answers 404). */
  accounts: string | readonly BreakGlassAccount[] | undefined;
  /** Signs the sessions: a dedicated BREAK_GLASS_SECRET is best; the app's site/signing secret works. Required when on. */
  secret: string | undefined;
  /** Session length. Default 30 minutes, at most 4 hours. */
  ttlMs?: number;
  /** Sessions issued before this time (ms, e.g. from BREAK_GLASS_REVOKED_BEFORE) stop working: "sign every emergency session out". */
  revokedBefore?: number;
  trustedHops?: number;
  /** Per IP and per email: 5 wrong tries per 15 minutes. Global: 30. Pass a shared (Redis) store with more than one server. */
  attempts?: { byClient: AttemptStore; byEmail: AttemptStore };
  /** Every attempt, success or not. Default: one JSON line on console.warn tagged [break-glass]. */
  onEvent?: (e: BreakGlassEvent) => void;
  now?: () => number;
}

export interface BreakGlassEvent {
  type: 'success' | 'failure' | 'blocked' | 'misconfigured';
  app: string; stage: string; email?: string; ip: string; at: string; reason?: string;
}

export const BREAK_GLASS_LIMITS: AttemptLimits = { perClient: 5, global: 30, windowMs: 15 * 60_000 };

// Unknown emails still pay for one scrypt check against this, so the answer time doesn't reveal which emails exist.
const DUMMY_HASH = 'scrypt$16384$8$1$AAAAAAAAAAAAAAAAAAAAAA$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';

export function createBreakGlass(opts: BreakGlassOptions) {
  const now = opts.now ?? Date.now;
  const accounts = typeof opts.accounts === 'string' || opts.accounts === undefined
    ? parseBreakGlassAccounts(opts.accounts, (e) => console.error(`[break-glass] ignoring malformed BREAK_GLASS_ACCOUNTS entry for ${e}`))
    : [...opts.accounts];
  const secret = (opts.secret ?? '').trim();
  const ttlMs = Math.min(opts.ttlMs ?? 30 * 60_000, 4 * 3_600_000);
  const revokedBefore = opts.revokedBefore ?? 0;
  const byClient = opts.attempts?.byClient ?? createMemoryAttemptStore(BREAK_GLASS_LIMITS, now);
  const byEmail = opts.attempts?.byEmail ?? createMemoryAttemptStore(BREAK_GLASS_LIMITS, now);
  const lastStep = new Map<string, number>(); // email → last TOTP step used (a code works once)
  const emit = opts.onEvent ?? ((e: BreakGlassEvent) => console.warn(`[break-glass] ${JSON.stringify(e)}`));
  const enabled = accounts.length > 0 && !!secret;
  if (accounts.length > 0 && !secret) console.error('[break-glass] BREAK_GLASS_ACCOUNTS is set but there is no secret: emergency sign-in is OFF');

  const event = (type: BreakGlassEvent['type'], ip: string, email?: string, reason?: string) =>
    emit({ type, app: opts.app, stage: opts.stage, email, ip, at: new Date(now()).toISOString(), reason });

  async function check(body: unknown, ip: string): Promise<{ ok: true; email: string } | { ok: false; status: number; retryAfter?: number }> {
    const b = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
    const email = typeof b.email === 'string' ? b.email.trim().toLowerCase().slice(0, 254) : '';
    const wait = Math.max(await byClient.retryAfter(ip), email ? await byEmail.retryAfter(email) : 0);
    if (wait > 0) { event('blocked', ip, email || undefined); return { ok: false, status: 429, retryAfter: wait }; }

    const acct = accounts.find((a) => a.email === email);
    const passOk = await verifySitePassword(b.password, acct?.passwordHash ?? DUMMY_HASH);
    const step = acct ? totpMatch(acct.totpSecret, b.code, now()) : null;
    const replay = step !== null && (lastStep.get(email) ?? -1) >= step;
    if (!acct || !passOk || step === null || replay) {
      await byClient.recordFailure(ip);
      if (email) await byEmail.recordFailure(email);
      event('failure', ip, email || undefined, !acct ? 'unknown email' : !passOk ? 'wrong password' : replay ? 'code reused' : 'wrong code');
      return { ok: false, status: 401 };
    }
    lastStep.set(email, step);
    await byClient.recordSuccess(ip);
    await byEmail.recordSuccess(email);
    event('success', ip, email);
    return { ok: true, email };
  }

  return {
    enabled,
    ttlMs,

    /**
     * POST handler. Body `{ email, password, code }`. 200 `{ token, email, expiresAt }`; one generic 401 for any wrong
     * part; 429 with Retry-After when limited; 404 when the feature is off. `extra` lets the app add fields to the answer
     * (its user row, a site pass), or refuse with a message by returning null.
     */
    login(extra?: (email: string, req: SiteRequest) => Promise<Record<string, unknown> | null>) {
      return async (req: SiteRequest, res: SiteResponse) => {
        const ip = clientIp(req.header('x-forwarded-for'), req.socket?.remoteAddress, opts.trustedHops ?? 1);
        res.setHeader('Cache-Control', 'no-store');
        if (!enabled) { event('misconfigured', ip, undefined, 'off'); return res.status(404).json({ error: 'Not found' }); }
        try {
          const r = await check(req.body, ip);
          if (!r.ok) {
            if (r.retryAfter) res.setHeader('Retry-After', String(r.retryAfter));
            return res.status(r.status).json({ error: r.status === 429 ? 'Too many tries. Wait and try again.' : BREAK_GLASS_ERROR });
          }
          const t = now();
          const session: BreakGlassSession = { email: r.email, iat: t, exp: t + ttlMs, app: opts.app, stage: opts.stage, jti: randomBytes(9).toString('base64url') };
          const more = extra ? await extra(r.email, req) : {};
          if (more === null) { event('failure', ip, r.email, 'refused by app'); return res.status(403).json({ error: BREAK_GLASS_ERROR }); }
          return res.status(200).json({ ...more, token: issueBreakGlassToken(secret, session), email: r.email, expiresAt: session.exp });
        } catch (err) {
          console.error('[break-glass] login error', err);
          return res.status(500).json({ error: BREAK_GLASS_ERROR });
        }
      };
    },

    /** The session behind a `bg1.` bearer token, or null. Pure: no Firebase, no database. */
    verify(token: unknown): BreakGlassSession | null {
      if (!enabled) return null;
      const s = verifyBreakGlassToken(token, secret, opts.app, opts.stage, now(), revokedBefore);
      // Removing an email from BREAK_GLASS_ACCOUNTS (and redeploying) ends its sessions at once.
      return s && accounts.some((a) => a.email === s.email) ? s : null;
    },

    isToken: (token: unknown): token is string => typeof token === 'string' && token.startsWith(BREAK_GLASS_PREFIX),
  };
}

export type BreakGlass = ReturnType<typeof createBreakGlass>;
