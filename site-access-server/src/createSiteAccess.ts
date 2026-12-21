/**
 * The site password for one app's API. Wire it in once (see ../../SITE_ACCESS.md):
 *
 *   const site = createSiteAccess({ appName: 'pixitube', stage: env.STAGE, password: env.SITE_PASSWORD, secret: env.SIGNING_SECRET,
 *     production: isProd, ...firebaseSiteAccess(getAdminApp, { app: 'pixitube', stage: env.STAGE, hasServiceAccount }) });
 *   app.get(site.paths.status, site.status);
 *   app.post(site.paths.unlock, site.unlock);        // after express.json()
 *   app.post(site.paths.account, site.unlockWithAccount);
 *   app.use(site.middleware);                        // after health + raw-body webhooks, before every other route
 *
 * Settings: the Firestore document (`source`, edited from the control panel) wins; without one, `password` (SITE_PASSWORD).
 * Express-free: the handlers take the few request/response members they use, so Express's own types fit.
 */
import { accessIdentity, credentialsMatch, issueToken, passwordVersion, secretMatches, siteKeyHex, verifyToken } from './token.js';
import { DEFAULT_LIMITS, createMemoryAttemptStore, type AttemptLimits, type AttemptStore } from './attempts.js';
import { DEFAULT_BASE_PATH, SITE_ACCESS_HEADER, SITE_ACCESS_QUERY, SITE_LOCKED_ERROR, clientIp, decideAccess } from './policy.js';
import { verifySitePassword } from './password.js';
import { accountAllowed, isOwner, normalizeStage, parseOwnerEmails, type RemoteConfig, type SiteAccessSource, type SiteAccount } from './remote.js';

export interface SiteAccessOptions {
  /** The app's slug (the key in custom claims `apps`, and in the Firestore document id). */
  appName: string;
  /** dev | test | prod | local: which Firestore document. Default 'local'. */
  stage?: string;
  /** SITE_PASSWORD: used while there is no Firestore document (or it can't be read). Empty = public. */
  password: string | undefined;
  /** Optional: also ask a username with the env password. */
  username?: string;
  /**
   * Signs the tokens. Required in production when the site can be locked (createSiteAccess throws without it, so a
   * misconfigured deploy fails to start instead of signing with something guessable). Never the password itself.
   */
  secret?: string;
  production: boolean;
  /** The Firestore settings (firebaseSiteAccess().source). Re-read every `refreshMs` (default 30 s). */
  source?: SiteAccessSource;
  refreshMs?: number;
  /** Turns a Firebase ID token into an account (firebaseSiteAccess().verifyAccount). Enables "sign in instead". */
  verifyAccount?: (idToken: string) => Promise<SiteAccount>;
  /** Always let these verified emails in by signing in, on every stage. Default: SITE_ACCESS_OWNER_EMAILS, else DEFAULT_OWNER_EMAILS. */
  ownerEmails?: readonly string[];
  ttlDays?: number;
  /** Default true: every caller needs the token, not only browsers. See policy.ts decideAccess. */
  strict?: boolean;
  /** Proxies in front of the API that append to X-Forwarded-For (ALB = 1, CloudFront → ALB = 2). Default 1. */
  trustedHops?: number;
  /** Where the gate's endpoints live. Default /api/site-access. */
  basePath?: string;
  /** Extra paths that skip the gate (server-to-server webhooks): exact, or a prefix ending in `/` or `*`. */
  exemptPaths?: readonly string[];
  /** Path prefixes whose requests may carry the token as `?sa=` (media files: a <video>/<img> can't send headers). */
  queryTokenPaths?: readonly string[];
  /** Wrong-password store; default this process's memory. Pass a Redis-backed one when running more than one server. */
  attempts?: AttemptStore;
  limits?: AttemptLimits;
  /**
   * Never public: with no password anywhere (and even when the Firestore document says off) the lock stays on and only
   * accounts get in (owners, superadmins, invited emails, people with a role on the app). For the control panel itself.
   */
  alwaysLocked?: boolean;
  /** Default: send `X-Robots-Tag: noindex, nofollow` on every answer while locked. */
  noindex?: boolean;
  now?: () => number;
  log?: (msg: string, err?: unknown) => void;
}

export interface SiteRequest {
  method: string;
  originalUrl?: string;
  url?: string;
  body?: unknown;
  query?: Record<string, unknown>;
  header(name: string): string | undefined;
  socket?: { remoteAddress?: string };
}
export interface SiteResponse {
  setHeader(name: string, value: string): unknown;
  status(code: number): SiteResponse;
  json(body: unknown): unknown;
}
type Next = (err?: unknown) => void;

/** What is in force right now. */
interface State {
  from: 'env' | 'remote' | 'unavailable';
  enabled: boolean;
  /** Password fingerprint tokens must carry (env password); undefined = not checked (Firestore uses revokedBefore). */
  pv?: string;
  revokedBefore: number;
  username: string;
  /** Is there a password way in at all (the panel may allow listed accounts only)? */
  hasPassword: boolean;
  emails: string[];
  checkPassword: (body: { username?: unknown; password?: unknown }) => Promise<boolean>;
}

export function createSiteAccess(opts: SiteAccessOptions) {
  const app = opts.appName;
  const stage = normalizeStage(opts.stage);
  const envPassword = (opts.password ?? '').trim();
  const envUsername = (opts.username ?? '').trim();
  const now = opts.now ?? Date.now;
  const log = opts.log ?? ((m: string, e?: unknown) => console.warn(`[site-access] ${m}`, e ?? ''));
  const strict = opts.strict ?? true;
  const owners = opts.ownerEmails
    ? opts.ownerEmails.map((e) => e.trim().toLowerCase()).filter(Boolean)
    : parseOwnerEmails(typeof process !== 'undefined' ? process.env.SITE_ACCESS_OWNER_EMAILS : undefined);
  const basePath = (opts.basePath ?? DEFAULT_BASE_PATH).replace(/\/$/, '');
  const trustedHops = opts.trustedHops ?? 1;
  const ttlMs = (opts.ttlDays ?? 30) * 86_400_000;
  const noindex = opts.noindex ?? true;
  const attempts = opts.attempts ?? createMemoryAttemptStore(opts.limits ?? DEFAULT_LIMITS, now);

  const secret = (opts.secret ?? '').trim();
  const always = opts.alwaysLocked === true;
  const canLock = always || envPassword.length > 0 || !!opts.source;
  if (canLock && opts.production && !secret) {
    throw new Error(`${app}: the site password is configured but the signing secret is missing. Set it before deploying.`);
  }
  if (envPassword && secret && secret === envPassword) throw new Error(`${app}: the signing secret must not be the site password.`);
  const signingSecret = secret || `iris-site-access-dev:${app}`;

  // One signing key per app and stage, whatever the password: a CDN edge function can keep it, and changing the
  // password signs everyone out through the token's `pv` (env) or revokedBefore (Firestore) instead.
  const keyHex = siteKeyHex(signingSecret, app, stage);
  const envState: State = {
    from: 'env',
    enabled: always || envPassword.length > 0,
    pv: envPassword ? passwordVersion(signingSecret, accessIdentity(envUsername, envPassword)) : undefined,
    revokedBefore: 0,
    username: envUsername,
    hasPassword: envPassword.length > 0,
    emails: [],
    checkPassword: async (b) => credentialsMatch(b, { username: envUsername, password: envPassword }),
  };
  const remoteState = (c: RemoteConfig): State => ({
    from: 'remote',
    enabled: always || c.enabled,
    revokedBefore: c.revokedBefore,
    username: c.passwordHash ? c.username : '',
    hasPassword: !!c.passwordHash,
    emails: c.emails,
    checkPassword: async (b) => {
      const pass = await verifySitePassword(b.password, c.passwordHash);
      const user = !c.username || secretMatches(typeof b.username === 'string' ? b.username.trim() : b.username, c.username);
      return pass && user;
    },
  });
  // The settings could not be read and there is no env password: stay locked (fail closed) and keep trying.
  const unavailable: State = { ...envState, from: 'unavailable', enabled: true, pv: '!', checkPassword: async () => false };

  // Until the first read: locked in production, the env settings elsewhere.
  let state: State = opts.source && opts.production && !envPassword ? unavailable : envState;
  let loaded = !opts.source;
  let failing = false;

  async function refresh(): Promise<void> {
    if (!opts.source) return;
    try {
      const c = await opts.source.load();
      state = c ? remoteState(c) : envState;
      if (failing) log('settings readable again');
      failing = false;
    } catch (err) {
      // Fail closed only in production; a dev machine that can't reach Firestore falls back to SITE_PASSWORD (or open).
      const fallback = envPassword || !opts.production ? envState : unavailable;
      if (!failing) log(`could not read the settings; ${loaded ? 'keeping the last ones' : fallback === envState ? (envPassword ? 'using SITE_PASSWORD' : 'not production, so open') : 'staying locked'}`, err);
      failing = true;
      if (!loaded) state = fallback;
    }
    loaded = true;
  }
  const withTimeout = (p: Promise<void>, ms: number) => Promise.race([p, new Promise<void>((r) => setTimeout(r, ms))]);
  const ready = opts.source ? withTimeout(refresh(), 5000).then(() => { loaded = true; }) : Promise.resolve();
  if (opts.source) {
    const t = setInterval(() => { void refresh(); }, opts.refreshMs ?? 30_000);
    (t as { unref?: () => void }).unref?.();
  }

  const tokenValid = (token: unknown): boolean => state.enabled && verifyToken(token, keyHex, now(), state.revokedBefore, state.pv);
  const issue = (ttl: number, at = now()) => issueToken(keyHex, Math.max(at, state.revokedBefore), ttl, state.pv);
  const pathOf = (req: SiteRequest) => (req.originalUrl ?? req.url ?? '/').split('?')[0];
  const tokenOf = (req: SiteRequest, path: string): string | undefined => {
    const header = req.header(SITE_ACCESS_HEADER);
    if (header) return header;
    const q = req.query?.[SITE_ACCESS_QUERY];
    return typeof q === 'string' && (opts.queryTokenPaths ?? []).some((p) => path.startsWith(p)) ? q : undefined;
  };
  const queryToken = (url: string | undefined): string | null => {
    try { return new URL(url ?? '', 'http://x').searchParams.get(SITE_ACCESS_QUERY); } catch { return null; }
  };
  const clientOf = (req: SiteRequest) => clientIp(req.header('x-forwarded-for'), req.socket?.remoteAddress, trustedHops);

  /** Shared by both ways in: limits, then the check, then a token. */
  async function gate(req: SiteRequest, res: SiteResponse, check: () => Promise<boolean>, wrong: string) {
    res.setHeader('Cache-Control', 'no-store');
    await ready;
    if (!state.enabled) return void res.json({ required: false });
    const client = clientOf(req);
    const wait = await attempts.retryAfter(client);
    if (wait) {
      res.setHeader('Retry-After', String(wait));
      return void res.status(429).json({ error: 'too_many_attempts', retryAfter: wait });
    }
    if (!(await check())) {
      await attempts.recordFailure(client);
      return void res.status(401).json({ error: wrong });
    }
    await attempts.recordSuccess(client);
    res.json(issue(ttlMs));
  }

  const internal = new Map<number, { token: string; expiresAt: number; pv?: string; revokedBefore: number }>();

  return {
    get enabled() { return state.enabled; },
    /** Where the settings in force come from: env (SITE_PASSWORD), remote (Firestore) or unavailable (locked). */
    get from() { return state.from; },
    strict,
    paths: { unlock: basePath, status: `${basePath}/status`, account: `${basePath}/account` },
    /** The signing key as hex, for a CDN edge function that checks `?sa=`. Stable for the app's stage. */
    keyHex,
    ready,
    refresh,
    tokenValid,

    /** GET status: is the site locked, which ways in are open (password, username, account sign-in), is the caller's token good? */
    async status(req: SiteRequest, res: SiteResponse) {
      res.setHeader('Cache-Control', 'no-store');
      await ready;
      const on = state.enabled;
      res.json({
        required: on,
        password: on && state.hasPassword,
        username: on && !!state.username,
        signIn: on && !!opts.verifyAccount && (state.from !== 'unavailable' || owners.length > 0),
        granted: !on || tokenValid(req.header(SITE_ACCESS_HEADER)),
      });
    },

    /** POST unlock: `{ password, username? }` → `{ token, expiresAt }`; 401 wrong, 429 too many tries. Needs a JSON body parser. */
    unlock(req: SiteRequest, res: SiteResponse) {
      const body = (req.body ?? {}) as { username?: unknown; password?: unknown };
      return gate(req, res, () => state.checkPassword(body), 'wrong_password');
    },

    /** POST account: `{ idToken }` (Firebase) → a token when the account is allowed (listed email, super admin, app role). */
    unlockWithAccount(req: SiteRequest, res: SiteResponse) {
      const idToken = (req.body as { idToken?: unknown } | undefined)?.idToken;
      return gate(req, res, async () => {
        if (!opts.verifyAccount || typeof idToken !== 'string' || !idToken) return false;
        try {
          const account = await opts.verifyAccount(idToken);
          // Owners get in even when Firestore can't be read; everyone else needs the settings.
          if (isOwner(account, owners)) return true;
          return state.from !== 'unavailable' && accountAllowed(account, state.emails, app);
        } catch {
          return false;
        }
      }, 'account_not_allowed');
    },

    /** Refuses calls without a valid token (401 `{ error: 'site_locked' }`, which the client gate listens for). */
    async middleware(req: SiteRequest, res: SiteResponse, next: Next) {
      if (!loaded) await ready;
      if (!state.enabled) return next();
      if (noindex) res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      // The full path, not req.path: under a mount (app.use('/forum', ...)) req.path is relative.
      const path = pathOf(req);
      const decision = decideAccess({
        enabled: true, strict, method: req.method, path, origin: req.header('origin'), tokenValid: tokenValid(tokenOf(req, path)),
        basePath, exemptPaths: opts.exemptPaths,
      });
      if (decision === 'allow') return next();
      res.status(401).json({ error: SITE_LOCKED_ERROR, siteLocked: true });
    },

    /** For a WebSocket upgrade (not an Express route): the token travels as `?sa=` on the socket URL. */
    socketAllowed: (url: string | undefined) => !state.enabled || tokenValid(queryToken(url)),
    /** The socket's token from its URL, or null. */
    socketToken: (url: string | undefined) => (state.enabled ? queryToken(url) : null),

    /**
     * A pass the API mints itself: for its own loopback calls (ffmpeg reading /media), or to sign media links while
     * the site is public so a CDN edge check still passes. Valid even while the lock is off. Renewed before it ages.
     */
    internalPass(ttl = 6 * 3_600_000): string {
      const t = now();
      let pass = internal.get(ttl);
      if (!pass || pass.pv !== state.pv || pass.revokedBefore !== state.revokedBefore || pass.expiresAt - t < ttl / 6) {
        pass = { ...issue(ttl, t), pv: state.pv, revokedBefore: state.revokedBefore };
        internal.set(ttl, pass);
      }
      return pass.token;
    },
  };
}

export type SiteAccess = ReturnType<typeof createSiteAccess>;
