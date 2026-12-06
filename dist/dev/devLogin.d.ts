import type { AuthUser } from '../types';
export interface DevPersona {
    /** Stable id; the uid is `dev-<key>`. */
    key: string;
    name: string;
    email: string;
    /** One short line shown on the button, e.g. what this account is for. */
    note?: string;
}
export interface DevLoginConfig {
    enabled: boolean;
    /** Who can be signed in as. Defaults to DEFAULT_DEV_PERSONAS. */
    personas?: DevPersona[];
}
/** Two trainers (so a trade, a bid or a message has someone on the other side) and an admin. */
export declare const DEFAULT_DEV_PERSONAS: DevPersona[];
/** Is this hostname a developer's own machine or LAN (never a deployed site)? */
export declare function isLocalDevHost(host: string | null | undefined): boolean;
export declare function devLoginAllowed(o: {
    enabled?: boolean;
    isDevBuild: boolean;
    isWeb: boolean;
    host?: string | null;
}): boolean;
export declare const devUid: (p: DevPersona) => string;
/** JWT-shaped, deliberately unsigned (`alg: none`): readable by a dev-trust API, worthless anywhere tokens are verified. */
export declare function makeDevIdToken(p: DevPersona, nowSec?: number): string;
export declare function devAuthUser(p: DevPersona): AuthUser;
/** The saved persona key, if one of `personas` was signed in before. */
export declare function restoreDevSession(personas: DevPersona[]): DevPersona | null;
export declare function setDevSession(p: DevPersona | null): void;
/** A fresh token for the signed-in dev persona, or null when there is no dev session. */
export declare function getDevIdToken(): string | null;
/** Resolve what an app passed as `config.devLogin` for this bundle and page. */
export declare function resolveDevPersonas(cfg: DevLoginConfig | undefined, env: {
    isDevBuild: boolean;
    isWeb: boolean;
    host?: string | null;
}): DevPersona[];
//# sourceMappingURL=devLogin.d.ts.map