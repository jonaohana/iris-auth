/**
 * Wrong-password limits: per client, plus a global ceiling as a backstop if the client key is forged. The default store
 * is this process's memory; with more than one API server pass a shared store (Redis) so a brute force spread over
 * them still adds up (see `counterRetryAfter` and README).
 */
export interface AttemptLimits {
    perClient: number;
    global: number;
    windowMs: number;
}
export declare const DEFAULT_LIMITS: AttemptLimits;
export interface AttemptStore {
    /** Seconds to wait before another try, or 0 when allowed. */
    retryAfter(client: string): number | Promise<number>;
    recordFailure(client: string): void | Promise<void>;
    recordSuccess(client: string): void | Promise<void>;
}
export declare function createMemoryAttemptStore(cfg?: AttemptLimits, now?: () => number): AttemptStore;
/**
 * For a shared counter store (Redis): each counter lives one window from its first failure. Given the client's and the
 * global counts and their remaining TTLs, the seconds to wait, or 0.
 */
export declare function counterRetryAfter(c: {
    mine: number;
    mineTtlMs: number;
    global: number;
    globalTtlMs: number;
}, cfg?: Pick<AttemptLimits, 'perClient' | 'global'>): number;
//# sourceMappingURL=attempts.d.ts.map