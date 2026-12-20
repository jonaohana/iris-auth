"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createBreakGlassClient = createBreakGlassClient;
const webStorage = () => {
    try {
        return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
    }
    catch {
        return null;
    }
};
const originOf = (url) => { const m = /^(https?:\/\/[^/]+)/i.exec(url); return m ? m[1] : ''; };
function createBreakGlassClient(opts) {
    const storage = opts.storage ?? webStorage();
    const key = opts.storageKey ?? `${opts.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:breakGlass`;
    const listeners = new Set();
    let session = null;
    const read = (raw) => {
        try {
            const s = raw ? JSON.parse(raw) : null;
            session = s && typeof s.token === 'string' && typeof s.expiresAt === 'number' && s.expiresAt > Date.now() ? s : null;
        }
        catch {
            session = null;
        }
    };
    const first = storage?.getItem(key) ?? null;
    const ready = first instanceof Promise ? first.then(read).catch(() => { }) : (read(first), Promise.resolve());
    function set(next) {
        session = next;
        try {
            if (next)
                storage?.setItem(key, JSON.stringify(next));
            else
                storage?.removeItem(key);
        }
        catch { /* private mode */ }
        listeners.forEach((l) => l(next));
    }
    const current = () => {
        if (session && session.expiresAt <= Date.now())
            set(null);
        return session;
    };
    return {
        ready,
        session: current,
        token: () => current()?.token ?? null,
        active: () => !!current(),
        subscribe(l) { listeners.add(l); return () => { listeners.delete(l); }; },
        /** Ends the emergency session on this device (its token simply expires on the server). */
        clear: () => set(null),
        async login(input) {
            let res;
            try {
                res = await fetch(`${originOf(opts.apiUrl)}${opts.path ?? '/api/break-glass/login'}`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                    body: JSON.stringify(input),
                });
            }
            catch {
                throw new Error('Could not reach the server.');
            }
            const body = await res.json().catch(() => null);
            if (res.status === 429)
                throw new Error(body?.error || 'Too many tries. Wait and try again.');
            if (res.status === 404)
                throw new Error('Emergency sign-in is not set up on this server.');
            if (!res.ok || typeof body?.token !== 'string')
                throw new Error('Emergency sign-in failed.');
            if (body.sitePass)
                opts.siteAccess?.adopt(body.sitePass);
            set({ token: body.token, email: body.email, expiresAt: body.expiresAt });
            return body;
        },
    };
}
