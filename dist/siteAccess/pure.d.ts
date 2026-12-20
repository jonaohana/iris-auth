/**
 * Site password (client), the pure half: which requests carry the token, whether a stored token is still worth trying,
 * and what an API answer means. The server (`@iris/site-access-server`) is the authority; nothing here is a security check.
 */
export declare const SITE_ACCESS_HEADER = "x-site-access";
export declare const SITE_ACCESS_QUERY = "sa";
export declare const SITE_LOCKED_ERROR = "site_locked";
export declare const DEFAULT_BASE_PATH = "/api/site-access";
export declare function originOf(url: string): string | null;
/** Requests to the API's origin get the token; anything else (CDNs, Firebase, video hosts) never sees it. */
export declare function isApiRequest(url: string, apiUrl: string): boolean;
export declare function isSiteAccessEndpoint(url: string, basePath?: string): boolean;
/** Expiry (ms) written in the token payload, or null when it is not one of ours. Not a signature check. */
export declare function tokenExpiry(token: string | null | undefined, decode: (b64: string) => string): number | null;
export declare const isTokenFresh: (token: string | null | undefined, now: number, decode: (b64: string) => string) => boolean;
export declare function isSiteLockedBody(status: number, body: unknown): boolean;
/** The URL with `sa=<token>` (replacing any older one): for a WebSocket or a media file, which can't send headers. */
export declare function withTokenParam(url: string, token: string | null): string;
export type UnlockResult = {
    ok: true;
    token: string;
    expiresAt: number;
} | {
    ok: true;
    token: null;
} | {
    ok: false;
    reason: 'wrong';
} | {
    ok: false;
    reason: 'rate';
    retryAfter: number;
} | {
    ok: false;
    reason: 'network';
};
/** Map the POST unlock answer to what the splash shows. */
export declare function readUnlockResponse(status: number, body: any): UnlockResult;
export declare function unlockErrorMessage(result: UnlockResult, appName?: string): string | null;
//# sourceMappingURL=pure.d.ts.map