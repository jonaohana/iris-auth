/**
 * `@iris/site-access-server`: the server half of the iris site password (pre-launch / staging lock).
 * The client half (gate + splash) is `@iris/auth/site-access`. See ../SITE_ACCESS.md.
 */
export { createSiteAccess, type SiteAccess, type SiteAccessOptions, type SiteRequest, type SiteResponse, } from './createSiteAccess.js';
export { secretMatches, credentialsMatch, accessIdentity, accessKeyHex, siteKeyHex, passwordVersion, deriveSigningSecret, issueToken, verifyToken } from './token.js';
export { hashSitePassword, verifySitePassword } from './password.js';
export { SITE_ACCESS_COLLECTION, siteAccessDocId, normalizeStage, parseRemoteConfig, firestoreSource, accountAllowed, isOwner, parseOwnerEmails, DEFAULT_OWNER_EMAILS, type RemoteConfig, type SiteAccessSource, type FirestoreLike, type SiteAccount, } from './remote.js';
export { SITE_ACCESS_HEADER, SITE_ACCESS_QUERY, SITE_LOCKED_ERROR, DEFAULT_BASE_PATH, isExemptPath, decideAccess, clientIp, type AccessDecision } from './policy.js';
export { createMemoryAttemptStore, counterRetryAfter, DEFAULT_LIMITS, type AttemptStore, type AttemptLimits } from './attempts.js';
export { firebaseSiteAccess, type FirebaseAppLike } from './firebase.js';
export { createBreakGlass, parseBreakGlassAccounts, verifyBreakGlassToken, issueBreakGlassToken, totpAt, totpMatch, base32Encode, base32Decode, BREAK_GLASS_PREFIX, BREAK_GLASS_ERROR, BREAK_GLASS_LIMITS, type BreakGlass, type BreakGlassOptions, type BreakGlassAccount, type BreakGlassSession, type BreakGlassEvent, } from './breakGlass.js';
//# sourceMappingURL=index.d.ts.map