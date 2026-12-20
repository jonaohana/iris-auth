/** Constant-time string comparison (hashing first makes the lengths equal). Empty never matches. */
export declare function secretMatches(given: unknown, expected: string): boolean;
/** Username (when the site has one) and password, both always compared so timing says nothing about which was wrong. */
export declare function credentialsMatch(given: {
    username?: unknown;
    password?: unknown;
}, expected: {
    username: string;
    password: string;
}): boolean;
/** What the token key is derived from: the password, or username + password when the site has a username. */
export declare const accessIdentity: (username: string, password: string) => string;
/**
 * The token key as a hex STRING. A CDN edge function (CloudFront Functions) can only be given its key as a string, so
 * both sides sign with these hex characters as UTF-8 bytes, never the raw digest.
 */
export declare function accessKeyHex(secret: string, identity: string): string;
/**
 * `pv`: a fingerprint of the password in force (passwordVersion), so changing SITE_PASSWORD signs everyone out while
 * the signing key itself stays the same (a CDN edge function keeps working).
 */
export declare function issueToken(keyHex: string, now: number, ttlMs: number, pv?: string): {
    token: string;
    expiresAt: number;
};
/**
 * `revokedBefore` (ms): tokens issued before it are refused (sign everyone out); tokens without `iat` count as issued
 * at 0. `pv`: when given, the token must carry the same password fingerprint.
 */
export declare function verifyToken(token: unknown, keyHex: string, now: number, revokedBefore?: number, pv?: string): boolean;
/** Short fingerprint of a password (and username) under the secret: goes in tokens as `pv`. Reveals nothing usable. */
export declare function passwordVersion(secret: string, identity: string): string;
/** The one signing key of an app's stage. Stable: password changes revoke tokens through `pv` / revokedBefore instead. */
export declare const siteKeyHex: (secret: string, app: string, stage: string) => string;
/**
 * A signing secret derived from secrets the app already has (admin key, database URL, Firebase service account), for
 * apps that don't set SITE_ACCESS_SECRET yet. Empty when none is set. Never the password. Rotating any of them signs
 * everyone out, nothing worse. Prefer a dedicated SITE_ACCESS_SECRET.
 */
export declare function deriveSigningSecret(...candidates: (string | undefined | null)[]): string;
//# sourceMappingURL=token.d.ts.map