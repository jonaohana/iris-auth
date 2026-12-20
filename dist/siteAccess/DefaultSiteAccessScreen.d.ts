import React, { type ReactNode } from 'react';
import type { LoginLook } from '../components/loginLook';
import type { SiteAccessScreenProps } from './types';
/** The default splash's words and pictures; every app can set its own without writing a screen. */
export interface SplashCopy {
    /** Default: "<App> isn't open yet". */
    title?: string;
    /** Default: "Enter the password to come in." */
    message?: string;
    /** Logo or wordmark above the card. */
    brand?: ReactNode;
    /** Full-page backdrop behind everything (an image, an animation). */
    backdrop?: ReactNode;
    /** Page colour when there is no backdrop. */
    background?: string;
}
/** A plain, themable splash: page, optional logo, one card with the form. Apps that want more pass `renderScreen`. */
export declare function DefaultSiteAccessScreen(props: SiteAccessScreenProps & SplashCopy & {
    look?: LoginLook;
}): React.JSX.Element;
//# sourceMappingURL=DefaultSiteAccessScreen.d.ts.map