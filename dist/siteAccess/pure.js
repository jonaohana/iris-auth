"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isTokenFresh = exports.DEFAULT_BASE_PATH = exports.SITE_LOCKED_ERROR = exports.SITE_ACCESS_QUERY = exports.SITE_ACCESS_HEADER = void 0;
exports.originOf = originOf;
exports.isApiRequest = isApiRequest;
exports.isSiteAccessEndpoint = isSiteAccessEndpoint;
exports.tokenExpiry = tokenExpiry;
exports.isSiteLockedBody = isSiteLockedBody;
exports.withTokenParam = withTokenParam;
exports.readUnlockResponse = readUnlockResponse;
exports.unlockErrorMessage = unlockErrorMessage;
/**
 * Site password (client), the pure half: which requests carry the token, whether a stored token is still worth trying,
 * and what an API answer means. The server (`@iris/site-access-server`) is the authority; nothing here is a security check.
 */
exports.SITE_ACCESS_HEADER = 'x-site-access';
exports.SITE_ACCESS_QUERY = 'sa';
exports.SITE_LOCKED_ERROR = 'site_locked';
exports.DEFAULT_BASE_PATH = '/api/site-access';
function originOf(url) {
    const m = /^(https?:\/\/[^/?#]+)/i.exec(url.trim());
    return m ? m[1].toLowerCase() : null;
}
/** Requests to the API's origin get the token; anything else (CDNs, Firebase, video hosts) never sees it. */
function isApiRequest(url, apiUrl) {
    const api = originOf(apiUrl);
    return !!api && originOf(url) === api;
}
function isSiteAccessEndpoint(url, basePath = exports.DEFAULT_BASE_PATH) {
    const esc = basePath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`${esc}(/|\\?|$)`).test(url);
}
/** Expiry (ms) written in the token payload, or null when it is not one of ours. Not a signature check. */
function tokenExpiry(token, decode) {
    if (!token)
        return null;
    const [payload, sig, extra] = token.split('.');
    if (!payload || !sig || extra !== undefined)
        return null;
    try {
        const b64 = payload.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (payload.length % 4)) % 4);
        const exp = JSON.parse(decode(b64))?.exp;
        return typeof exp === 'number' ? exp : null;
    }
    catch {
        return null;
    }
}
const isTokenFresh = (token, now, decode) => {
    const exp = tokenExpiry(token, decode);
    return exp !== null && exp > now;
};
exports.isTokenFresh = isTokenFresh;
function isSiteLockedBody(status, body) {
    return status === 401 && !!body && typeof body === 'object' && body.error === exports.SITE_LOCKED_ERROR;
}
/** The URL with `sa=<token>` (replacing any older one): for a WebSocket or a media file, which can't send headers. */
function withTokenParam(url, token) {
    const [base, hash = ''] = url.split('#');
    const [path, query = ''] = base.split('?');
    const params = query.split('&').filter((p) => p && !p.startsWith(`${exports.SITE_ACCESS_QUERY}=`));
    if (token)
        params.push(`${exports.SITE_ACCESS_QUERY}=${encodeURIComponent(token)}`);
    return `${path}${params.length ? `?${params.join('&')}` : ''}${hash ? `#${hash}` : ''}`;
}
/** Map the POST unlock answer to what the splash shows. */
function readUnlockResponse(status, body) {
    if (status === 200 && body && typeof body.token === 'string')
        return { ok: true, token: body.token, expiresAt: Number(body.expiresAt) };
    if (status === 200 && body?.required === false)
        return { ok: true, token: null };
    if (status === 401)
        return { ok: false, reason: 'wrong' };
    if (status === 429)
        return { ok: false, reason: 'rate', retryAfter: Math.max(1, Number(body?.retryAfter) || 60) };
    return { ok: false, reason: 'network' };
}
function unlockErrorMessage(result, appName = 'the site') {
    if (!('reason' in result))
        return null;
    if (result.reason === 'wrong')
        return 'That password is not right. Try again.';
    if (result.reason === 'rate' && 'retryAfter' in result) {
        const mins = Math.ceil(result.retryAfter / 60);
        return `Too many attempts. Try again in ${mins} minute${mins === 1 ? '' : 's'}.`;
    }
    return `We couldn't reach ${appName}. Check your connection and try again.`;
}
