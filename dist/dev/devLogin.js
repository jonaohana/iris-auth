"use strict";
// Dev sign-in: pick a made-up trainer on the login screen instead of typing a
// real password, so every signed-in flow can be exercised on a developer's
// machine (by a person, a test run or an AI agent).
//
// It is OFF unless all of these hold:
//   - the app passes `config.devLogin.enabled` to <AuthProvider>,
//   - the bundle is a development build (__DEV__),
//   - on web, the page is served from this machine or the local network.
//
// A dev session never touches Firebase. Its "ID token" is unsigned, so an API
// that verifies tokens (anything deployed) rejects it. A local API only reads
// it under its own dev-trust rule (development, no Firebase credentials,
// loopback). The client flag alone therefore grants nothing.
Object.defineProperty(exports, "__esModule", { value: true });
exports.devUid = exports.DEFAULT_DEV_PERSONAS = void 0;
exports.isLocalDevHost = isLocalDevHost;
exports.devLoginAllowed = devLoginAllowed;
exports.makeDevIdToken = makeDevIdToken;
exports.devAuthUser = devAuthUser;
exports.restoreDevSession = restoreDevSession;
exports.setDevSession = setDevSession;
exports.getDevIdToken = getDevIdToken;
exports.resolveDevPersonas = resolveDevPersonas;
/** Two trainers (so a trade, a bid or a message has someone on the other side) and an admin. */
exports.DEFAULT_DEV_PERSONAS = [
    { key: 'trainer', name: 'Dev Trainer', email: 'dev-trainer@iris.test', note: 'Everyday account' },
    { key: 'rival', name: 'Dev Rival', email: 'dev-rival@iris.test', note: 'The other side of a trade or match' },
    { key: 'admin', name: 'Dev Admin', email: 'dev-admin@iris.test', note: 'Add this email as an admin locally' },
];
const PRIVATE_V4 = /^(?:10\.|127\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)\d{1,3}(?:\.\d{1,3}){1,2}$/;
/** Is this hostname a developer's own machine or LAN (never a deployed site)? */
function isLocalDevHost(host) {
    if (!host)
        return false;
    const h = host.toLowerCase().replace(/^\[|\]$/g, '');
    if (h === 'localhost' || h === '::1')
        return true;
    if (h.endsWith('.localhost') || h.endsWith('.test'))
        return true;
    if (h.startsWith('local.'))
        return true; // hosts-file names such as local.<app>.com
    return PRIVATE_V4.test(h);
}
function devLoginAllowed(o) {
    if (!o.enabled || !o.isDevBuild)
        return false;
    return o.isWeb ? isLocalDevHost(o.host) : true;
}
const devUid = (p) => `dev-${p.key}`;
exports.devUid = devUid;
const b64url = (s) => {
    const g = globalThis;
    const b64 = typeof g.btoa === 'function' ? g.btoa(unescape(encodeURIComponent(s))) : g.Buffer.from(s, 'utf8').toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
/** JWT-shaped, deliberately unsigned (`alg: none`): readable by a dev-trust API, worthless anywhere tokens are verified. */
function makeDevIdToken(p, nowSec = Math.floor(Date.now() / 1000)) {
    const header = { alg: 'none', typ: 'JWT' };
    const claims = { sub: (0, exports.devUid)(p), user_id: (0, exports.devUid)(p), email: p.email, email_verified: true, name: p.name, dev: true, iat: nowSec, exp: nowSec + 3600 };
    return `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}.dev`;
}
function devAuthUser(p) {
    return {
        uid: (0, exports.devUid)(p),
        email: p.email,
        displayName: p.name,
        photoURL: null,
        phoneNumber: null,
        role: null,
        permissions: [],
        apps: {},
        tenants: {},
        claims: { dev: true },
    };
}
// ── The current dev session (one per browser profile / app run) ─────────────
const STORAGE_KEY = 'iris-auth-dev-session';
let active = null;
function storage() {
    try {
        const ls = globalThis.localStorage;
        return ls && typeof ls.getItem === 'function' ? ls : null; // native: none, so the session lasts until reload
    }
    catch {
        return null;
    }
}
/** The saved persona key, if one of `personas` was signed in before. */
function restoreDevSession(personas) {
    const key = storage()?.getItem(STORAGE_KEY) ?? null;
    active = (key && personas.find((p) => p.key === key)) || null;
    return active;
}
function setDevSession(p) {
    active = p;
    const s = storage();
    try {
        if (p)
            s?.setItem(STORAGE_KEY, p.key);
        else
            s?.removeItem(STORAGE_KEY);
    }
    catch {
        // Private mode / storage full: the session still works until reload.
    }
}
/** A fresh token for the signed-in dev persona, or null when there is no dev session. */
function getDevIdToken() {
    return active ? makeDevIdToken(active) : null;
}
/** Resolve what an app passed as `config.devLogin` for this bundle and page. */
function resolveDevPersonas(cfg, env) {
    if (!devLoginAllowed({ enabled: cfg?.enabled, ...env }))
        return [];
    return cfg?.personas?.length ? cfg.personas : exports.DEFAULT_DEV_PERSONAS;
}
