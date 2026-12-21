import { type AttemptLimits, type AttemptStore } from './attempts.js';
import { type SiteAccessSource, type SiteAccount } from './remote.js';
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
    socket?: {
        remoteAddress?: string;
    };
}
export interface SiteResponse {
    setHeader(name: string, value: string): unknown;
    status(code: number): SiteResponse;
    json(body: unknown): unknown;
}
type Next = (err?: unknown) => void;
export declare function createSiteAccess(opts: SiteAccessOptions): {
    readonly enabled: boolean;
    /** Where the settings in force come from: env (SITE_PASSWORD), remote (Firestore) or unavailable (locked). */
    readonly from: "env" | "remote" | "unavailable";
    strict: boolean;
    paths: {
        unlock: string;
        status: string;
        account: string;
    };
    /** The signing key as hex, for a CDN edge function that checks `?sa=`. Stable for the app's stage. */
    keyHex: string;
    ready: Promise<void>;
    refresh: () => Promise<void>;
    tokenValid: (token: unknown) => boolean;
    /** GET status: is the site locked, which ways in are open (password, username, account sign-in), is the caller's token good? */
    status(req: SiteRequest, res: SiteResponse): Promise<void>;
    /** POST unlock: `{ password, username? }` → `{ token, expiresAt }`; 401 wrong, 429 too many tries. Needs a JSON body parser. */
    unlock(req: SiteRequest, res: SiteResponse): Promise<undefined>;
    /** POST account: `{ idToken }` (Firebase) → a token when the account is allowed (listed email, super admin, app role). */
    unlockWithAccount(req: SiteRequest, res: SiteResponse): Promise<undefined>;
    /** Refuses calls without a valid token (401 `{ error: 'site_locked' }`, which the client gate listens for). */
    middleware(req: SiteRequest, res: SiteResponse, next: Next): Promise<void>;
    /** For a WebSocket upgrade (not an Express route): the token travels as `?sa=` on the socket URL. */
    socketAllowed: (url: string | undefined) => boolean;
    /** The socket's token from its URL, or null. */
    socketToken: (url: string | undefined) => string | null;
    /**
     * A pass the API mints itself: for its own loopback calls (ffmpeg reading /media), or to sign media links while
     * the site is public so a CDN edge check still passes. Valid even while the lock is off. Renewed before it ages.
     */
    internalPass(ttl?: number): string;
};
export type SiteAccess = ReturnType<typeof createSiteAccess>;
export {};
//# sourceMappingURL=createSiteAccess.d.ts.map