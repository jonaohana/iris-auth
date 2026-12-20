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
export const SITE_ACCESS_COLLECTION = 'siteAccess';
/** One spelling per stage: development → dev, production → prod, staging → test (apps and the panel name them differently). */
export function normalizeStage(stage) {
    const s = (stage ?? '').trim().toLowerCase();
    if (!s)
        return 'local';
    if (s === 'development' || s === 'develop')
        return 'dev';
    if (s === 'production')
        return 'prod';
    if (s === 'staging' || s === 'stage')
        return 'test';
    return s;
}
export const siteAccessDocId = (app, stage) => `${app}__${normalizeStage(stage)}`;
const normEmail = (e) => (typeof e === 'string' ? e.trim().toLowerCase() : '');
const isEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
/** Normalise a stored document; anything malformed is dropped. */
export function parseRemoteConfig(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const emails = Array.isArray(raw.emails) ? [...new Set(raw.emails.map(normEmail).filter(isEmail))] : [];
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v?.toMillis === 'function' ? v.toMillis() : 0);
    return {
        enabled: raw.enabled === true,
        passwordHash: typeof raw.passwordHash === 'string' && raw.passwordHash ? raw.passwordHash : null,
        username: typeof raw.username === 'string' ? raw.username.trim() : '',
        emails,
        revokedBefore: num(raw.revokedBefore),
        updatedAt: num(raw.updatedAt) || undefined,
        updatedBy: typeof raw.updatedBy === 'string' ? raw.updatedBy : undefined,
    };
}
export function firestoreSource(db, app, stage) {
    const path = `${SITE_ACCESS_COLLECTION}/${siteAccessDocId(app, stage)}`;
    return {
        async load() {
            const snap = await db.doc(path).get();
            return snap.exists ? parseRemoteConfig(snap.data()) : null;
        },
    };
}
/**
 * May this account come in without the password? Yes if its VERIFIED email is on the list, or it is a super admin, or
 * it holds any role on this app (custom claims `apps: { <app>: 'staff' | 'admin' }`, iris-auth access tiers).
 */
/**
 * Owners get through every app's lock by signing in, whatever its list says (Jonathan, 2026-12-18: "godmode").
 * Override per deploy with SITE_ACCESS_OWNER_EMAILS (comma-separated); the email must be verified.
 */
export const DEFAULT_OWNER_EMAILS = ['jona@jonaohana.com'];
export function parseOwnerEmails(raw) {
    if (raw === undefined || raw.trim() === '')
        return [...DEFAULT_OWNER_EMAILS];
    return [...new Set(raw.split(',').map(normEmail).filter(isEmail))];
}
export function isOwner(account, owners) {
    const email = normEmail(account.email);
    return !!email && account.emailVerified === true && owners.includes(email);
}
export function accountAllowed(account, emails, app) {
    const c = (account.claims ?? {});
    if (c.role === 'superadmin')
        return true;
    if (c.apps && typeof c.apps === 'object' && typeof c.apps[app] === 'string')
        return true;
    const email = normEmail(account.email);
    return !!email && account.emailVerified === true && emails.includes(email);
}
