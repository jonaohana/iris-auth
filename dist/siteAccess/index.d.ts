/**
 * `@iris/auth/site-access`: the client half of the iris site password (pre-launch / staging lock). The security lives
 * on the server (`@iris/site-access-server`); this keeps the token, gates the app and shows the splash. Each app brings
 * its own splash with `renderScreen` (+ `useSiteAccessForm`), or styles the default one. See iris-auth/SITE_ACCESS.md.
 */
export { createSiteAccessClient, type SiteAccessClient, type SiteAccessClientOptions, type SiteAccessStatus, type TokenStorage } from './client';
export { SiteAccessGate, type SiteAccessGateProps } from './SiteAccessGate';
export { DefaultSiteAccessScreen, type SplashCopy } from './DefaultSiteAccessScreen';
export { useSiteAccessForm } from './useSiteAccessForm';
export type { SiteAccessScreenProps, SiteAccessAccount } from './types';
export { firebaseSiteAccount } from './firebaseSiteAccount';
export { createBreakGlassClient, type BreakGlassClient, type BreakGlassClientOptions, type BreakGlassSessionInfo, type BreakGlassLoginResult } from './breakGlass';
export { SITE_ACCESS_HEADER, SITE_ACCESS_QUERY, SITE_LOCKED_ERROR, DEFAULT_BASE_PATH, isApiRequest, isSiteAccessEndpoint, isSiteLockedBody, isTokenFresh, tokenExpiry, readUnlockResponse, unlockErrorMessage, withTokenParam, type UnlockResult, } from './pure';
//# sourceMappingURL=index.d.ts.map