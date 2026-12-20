/**
 * Site password (client): keeps the token, adds it to every call to the API, and tells the gate when the API says the
 * site is locked (expired token or a changed password). One client per app:
 *
 *   export const siteAccess = createSiteAccessClient({ apiUrl: ENV.apiUrl, appName: 'Pixitube', storage: AsyncStorage });
 *   siteAccess.install();   // once, before anything calls the API
 */
import { type UnlockResult } from './pure';
/** AsyncStorage fits. Web defaults to localStorage; native without one keeps the token in memory only. */
export interface TokenStorage {
    getItem(key: string): string | null | Promise<string | null>;
    setItem(key: string, value: string): unknown;
    removeItem(key: string): unknown;
}
export interface SiteAccessClientOptions {
    /** The API's URL (any path on it); only its origin is used. */
    apiUrl: string;
    /** Shown on the default splash and in errors. */
    appName: string;
    basePath?: string;
    storage?: TokenStorage;
    storageKey?: string;
}
export type SiteAccessStatus = {
    required: boolean;
    granted: boolean;
    /** A password way in exists (the control panel may allow listed accounts only). */
    password: boolean;
    username: boolean;
    /** Listed accounts (and app admins) may sign in instead. */
    signIn: boolean;
};
export declare function createSiteAccessClient(opts: SiteAccessClientOptions): {
    appName: string;
    /** Resolves once a stored token has been read (instant on web). */
    ready: Promise<void>;
    token: () => string;
    hasFreshToken: (now?: number) => boolean;
    /** `url` with `?sa=<token>`, for a WebSocket or a media URL (they can't send headers). */
    withToken: (url: string) => string;
    /** Called when the API refuses the token; the gate shows the splash again. */
    onLocked(listener: () => void): () => void;
    lock: () => void;
    /** Use a pass the API handed out another way (the emergency sign-in returns one). */
    adopt(next: string): void;
    /** Called when a pass arrives through `adopt`; the gate opens. */
    onUnlocked(listener: () => void): () => void;
    /** Wrap the global fetch once so every API call (app code and iris packages alike) carries the token. */
    install(): void;
    status(): Promise<SiteAccessStatus>;
    unlock(password: string, username?: string): Promise<UnlockResult>;
    /** Trade a Firebase ID token for a pass (the account must be listed, or an admin of the app). */
    unlockWithAccount(idToken: string): Promise<UnlockResult>;
};
export type SiteAccessClient = ReturnType<typeof createSiteAccessClient>;
//# sourceMappingURL=client.d.ts.map