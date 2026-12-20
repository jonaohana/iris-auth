import React, { type ReactNode } from 'react';
import type { LoginLook } from '../components/loginLook';
import type { SiteAccessClient } from './client';
import type { SiteAccessAccount, SiteAccessScreenProps } from './types';
import { type SplashCopy } from './DefaultSiteAccessScreen';
export interface SiteAccessGateProps extends SplashCopy {
    client: SiteAccessClient;
    children: ReactNode;
    /** "Sign in instead" (listed accounts and app admins): usually `firebaseSiteAccount(auth, config)`. */
    account?: SiteAccessAccount;
    /** The app's own splash. It gets the gate's props; `useSiteAccessForm(props)` gives it the form state. */
    renderScreen?: (props: SiteAccessScreenProps) => ReactNode;
    /** Colours for the default splash (the same `look` LoginScreen takes). */
    look?: LoginLook;
    /** Default true on every platform. */
    enabled?: boolean;
}
/**
 * Until the visitor has a valid pass nothing inside mounts (so no API calls fire) and the splash shows. The API decides
 * whether the site is locked and which ways in are open (password, signing in with an allowed account).
 */
export declare function SiteAccessGate({ client, children, account, renderScreen, look, enabled, ...copy }: SiteAccessGateProps): React.JSX.Element;
//# sourceMappingURL=SiteAccessGate.d.ts.map