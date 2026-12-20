/**
 * Client half of the break-glass (emergency) login. Talks only to the app's own API, never to Firebase, so it works
 * when Firebase is down. The server half is `createBreakGlass` in `@iris/site-access-server` (see SITE_ACCESS.md).
 *
 *   export const breakGlass = createBreakGlassClient({ apiUrl, appName: 'Pixitube', siteAccess });
 *   await breakGlass.login({ email, password, code });   // throws with a message on failure
 *   breakGlass.token();                                    // 'bg1.…' while the session lasts, else null
 */
import type { SiteAccessClient, TokenStorage } from './client';
export interface BreakGlassSessionInfo {
    token: string;
    email: string;
    expiresAt: number;
}
export interface BreakGlassLoginResult<U = unknown> extends BreakGlassSessionInfo {
    user?: U;
    sitePass?: string | null;
}
export interface BreakGlassClientOptions {
    apiUrl: string;
    appName: string;
    /** Default /api/break-glass/login. */
    path?: string;
    storage?: TokenStorage;
    storageKey?: string;
    /** When the API also returns a site pass, hand it to the site lock so the gate opens too. */
    siteAccess?: Pick<SiteAccessClient, 'adopt'>;
}
export declare function createBreakGlassClient(opts: BreakGlassClientOptions): {
    ready: Promise<void>;
    session: () => BreakGlassSessionInfo;
    token: () => string;
    active: () => boolean;
    subscribe(l: (s: BreakGlassSessionInfo | null) => void): () => void;
    /** Ends the emergency session on this device (its token simply expires on the server). */
    clear: () => void;
    login<U = unknown>(input: {
        email: string;
        password: string;
        code: string;
    }): Promise<BreakGlassLoginResult<U>>;
};
export type BreakGlassClient = ReturnType<typeof createBreakGlassClient>;
//# sourceMappingURL=breakGlass.d.ts.map