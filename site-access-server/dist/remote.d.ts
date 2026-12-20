/**
 * The site password's settings kept in Firestore (the shared iris Firebase project), one document per app and stage:
 * `siteAccess/<app>__<stage>`. The control panel (iris-control, charmedenterprises.com) writes it; the Firebase console
 * is the backup way to edit it. Clients never read it: Firestore rules must deny `siteAccess/*` (admin SDK only).
 *
 *   enabled        boolean    lock on/off
 *   passwordHash   string?    hashSitePassword() output; none = no password way in
 *   username       string?    also ask a username with the password
 *   emails         string[]   accounts (verified email, any case) that may come in by signing in
 *   revokedBefore  number     ms; tokens issued earlier are refused ("sign everyone out", set on every password change)
 */
export declare const SITE_ACCESS_COLLECTION = "siteAccess";
export interface RemoteConfig {
    enabled: boolean;
    passwordHash: string | null;
    username: string;
    emails: string[];
    revokedBefore: number;
    updatedAt?: number;
    updatedBy?: string;
}
/** One spelling per stage: development → dev, production → prod, staging → test (apps and the panel name them differently). */
export declare function normalizeStage(stage: string | undefined | null): string;
export declare const siteAccessDocId: (app: string, stage: string) => string;
/** Normalise a stored document; anything malformed is dropped. */
export declare function parseRemoteConfig(raw: Record<string, unknown> | null | undefined): RemoteConfig | null;
/** Where the settings come from. `load` resolves null when there is no document (then the env password applies). */
export interface SiteAccessSource {
    load(): Promise<RemoteConfig | null>;
}
/** Minimal shape of firebase-admin's Firestore that we use (so this package needs no dependency). */
export interface FirestoreLike {
    doc(path: string): {
        get(): Promise<{
            exists: boolean;
            data(): Record<string, unknown> | undefined;
        }>;
    };
}
export declare function firestoreSource(db: FirestoreLike, app: string, stage: string): SiteAccessSource;
/** A signed-in account, from a verified Firebase ID token (plus the user's current custom claims). */
export interface SiteAccount {
    uid: string;
    email?: string | null;
    emailVerified?: boolean;
    claims?: Record<string, unknown> | null;
}
/**
 * May this account come in without the password? Yes if its VERIFIED email is on the list, or it is a super admin, or
 * it holds any role on this app (custom claims `apps: { <app>: 'staff' | 'admin' }`, iris-auth access tiers).
 */
/**
 * Owners get through every app's lock by signing in, whatever its list says (Jonathan, 2026-12-18: "godmode").
 * Override per deploy with SITE_ACCESS_OWNER_EMAILS (comma-separated); the email must be verified.
 */
export declare const DEFAULT_OWNER_EMAILS: readonly string[];
export declare function parseOwnerEmails(raw: string | undefined): string[];
export declare function isOwner(account: SiteAccount, owners: readonly string[]): boolean;
export declare function accountAllowed(account: SiteAccount, emails: readonly string[], app: string): boolean;
//# sourceMappingURL=remote.d.ts.map