import { type AttemptLimits, type AttemptStore } from './attempts.js';
import type { SiteRequest, SiteResponse } from './createSiteAccess.js';
export declare const BREAK_GLASS_PREFIX = "bg1.";
export declare const BREAK_GLASS_ERROR = "Emergency sign-in failed";
export interface BreakGlassAccount {
    email: string;
    passwordHash: string;
    totpSecret: string;
}
/** Parses BREAK_GLASS_ACCOUNTS. Malformed entries are skipped (and reported through `onBad`), never half-trusted. */
export declare function parseBreakGlassAccounts(raw: string | undefined, onBad?: (entry: string) => void): BreakGlassAccount[];
export declare function base32Decode(s: string): Buffer | null;
export declare function base32Encode(buf: Buffer): string;
export declare function totpAt(secretBase32: string, counter: number): string;
/** The matching time step (current ±1, for clock drift), or null. Compares every candidate in constant time. */
export declare function totpMatch(secretBase32: string, given: unknown, now: number): number | null;
export interface BreakGlassSession {
    email: string;
    iat: number;
    exp: number;
    app: string;
    stage: string;
    jti: string;
}
export declare function issueBreakGlassToken(secret: string, s: BreakGlassSession): string;
export declare function verifyBreakGlassToken(token: unknown, secret: string, app: string, stage: string, now: number, revokedBefore?: number): BreakGlassSession | null;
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
    attempts?: {
        byClient: AttemptStore;
        byEmail: AttemptStore;
    };
    /** Every attempt, success or not. Default: one JSON line on console.warn tagged [break-glass]. */
    onEvent?: (e: BreakGlassEvent) => void;
    now?: () => number;
}
export interface BreakGlassEvent {
    type: 'success' | 'failure' | 'blocked' | 'misconfigured';
    app: string;
    stage: string;
    email?: string;
    ip: string;
    at: string;
    reason?: string;
}
export declare const BREAK_GLASS_LIMITS: AttemptLimits;
export declare function createBreakGlass(opts: BreakGlassOptions): {
    enabled: boolean;
    ttlMs: number;
    /**
     * POST handler. Body `{ email, password, code }`. 200 `{ token, email, expiresAt }`; one generic 401 for any wrong
     * part; 429 with Retry-After when limited; 404 when the feature is off. `extra` lets the app add fields to the answer
     * (its user row, a site pass), or refuse with a message by returning null.
     */
    login(extra?: (email: string, req: SiteRequest) => Promise<Record<string, unknown> | null>): (req: SiteRequest, res: SiteResponse) => Promise<unknown>;
    /** The session behind a `bg1.` bearer token, or null. Pure: no Firebase, no database. */
    verify(token: unknown): BreakGlassSession | null;
    isToken: (token: unknown) => token is string;
};
export type BreakGlass = ReturnType<typeof createBreakGlass>;
//# sourceMappingURL=breakGlass.d.ts.map