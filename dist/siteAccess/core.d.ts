/**
 * `@iris/auth/site-access-core`: the site lock's client WITHOUT the iris sign-in (no firebaseSiteAccount), so an app
 * with its own Firebase sign-in can use the gate without pulling in the rest of iris-auth (expo-auth-session etc.).
 * It brings its own `SiteAccessAccount`. Everything else is the same as `@iris/auth/site-access`.
 */
export { createSiteAccessClient, type SiteAccessClient, type SiteAccessClientOptions, type SiteAccessStatus, type TokenStorage } from './client';
export { SiteAccessGate, type SiteAccessGateProps } from './SiteAccessGate';
export { DefaultSiteAccessScreen, type SplashCopy } from './DefaultSiteAccessScreen';
export { useSiteAccessForm } from './useSiteAccessForm';
export type { SiteAccessScreenProps, SiteAccessAccount } from './types';
export { createBreakGlassClient, type BreakGlassClient, type BreakGlassClientOptions, type BreakGlassSessionInfo, type BreakGlassLoginResult } from './breakGlass';
export { SITE_ACCESS_HEADER, SITE_ACCESS_QUERY, SITE_LOCKED_ERROR, DEFAULT_BASE_PATH, isApiRequest, isSiteAccessEndpoint, isSiteLockedBody, isTokenFresh, tokenExpiry, readUnlockResponse, unlockErrorMessage, withTokenParam, type UnlockResult, } from './pure';
export { EmergencyLoginCard, BackgroundTapCatcher, useTripleTap, type EmergencyLoginHandler, type EmergencyLoginInput } from '../components/EmergencyLogin';
//# sourceMappingURL=core.d.ts.map