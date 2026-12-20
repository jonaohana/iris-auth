"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.SiteAccessGate = SiteAccessGate;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const DefaultSiteAccessScreen_1 = require("./DefaultSiteAccessScreen");
/** Web: tell search engines not to index a locked site (the API also sends X-Robots-Tag). */
function markNoIndex() {
    if (react_native_1.Platform.OS !== 'web' || typeof document === 'undefined')
        return;
    if (document.querySelector('meta[name="robots"][data-site-access]'))
        return;
    const m = document.createElement('meta');
    m.name = 'robots';
    m.content = 'noindex, nofollow';
    m.setAttribute('data-site-access', '');
    document.head.appendChild(m);
}
const NOT_ALLOWED = "That account doesn't have access. Ask for an invite, or use the password.";
/**
 * Until the visitor has a valid pass nothing inside mounts (so no API calls fire) and the splash shows. The API decides
 * whether the site is locked and which ways in are open (password, signing in with an allowed account).
 */
function SiteAccessGate({ client, children, account, renderScreen, look, enabled = true, ...copy }) {
    const [state, setState] = (0, react_1.useState)(() => (!enabled || client.hasFreshToken() ? 'open' : 'checking'));
    const [status, setStatus] = (0, react_1.useState)(null);
    const [notice, setNotice] = (0, react_1.useState)(null);
    const stateRef = (0, react_1.useRef)(state);
    stateRef.current = state;
    /** Try the signed-in account (if any). `loud`: say so when it isn't allowed. */
    const tryAccount = (0, react_1.useCallback)(async (loud) => {
        if (!account)
            return false;
        const idToken = await account.getIdToken().catch(() => null);
        if (!idToken)
            return false;
        const result = await client.unlockWithAccount(idToken);
        if (result.ok) {
            setNotice(null);
            setState('open');
            return true;
        }
        if (loud) {
            setNotice('reason' in result && result.reason === 'rate' ? 'Too many attempts. Try again in a few minutes.' : NOT_ALLOWED);
            await account.signOut?.().catch(() => { });
            setState('locked');
        }
        return false;
    }, [account, client]);
    const load = (0, react_1.useCallback)(async () => {
        try {
            const r = await client.status();
            setStatus(r);
            if (r.required)
                markNoIndex();
            if (!r.required || r.granted)
                return setState('open');
            // Already signed in with an allowed account: straight in, no splash.
            if (r.signIn && (await tryAccount(false)))
                return;
            setState('locked');
        }
        catch (e) {
            console.warn('[site-access] status check failed', e);
            setState('unreachable');
        }
    }, [client, tryAccount]);
    (0, react_1.useEffect)(() => {
        if (!enabled)
            return;
        let cancelled = false;
        void client.ready.then(() => {
            if (cancelled)
                return;
            if (client.hasFreshToken()) {
                markNoIndex();
                setState('open');
            }
            else
                void load();
        });
        const off = client.onLocked(() => { setState('checking'); void load(); });
        // A pass handed over another way (the emergency sign-in) opens the gate at once.
        const offUnlocked = client.onUnlocked(() => { if (client.hasFreshToken()) {
            markNoIndex();
            setState('open');
        } });
        return () => { cancelled = true; off(); offUnlocked(); };
    }, [client, enabled, load]);
    // After a sign-in on the "sign in instead" screen, trade the account for a pass.
    (0, react_1.useEffect)(() => {
        if (!account || !enabled)
            return;
        return account.onChange(() => { if (stateRef.current === 'signin')
            void tryAccount(true); });
    }, [account, enabled, tryAccount]);
    if (state === 'open')
        return react_1.default.createElement(react_1.default.Fragment, null, children);
    if (state === 'checking')
        return null;
    if (state === 'signin' && account) {
        return react_1.default.createElement(react_1.default.Fragment, null, account.renderSignIn({ appName: client.appName, onCancel: () => setState('locked') }));
    }
    const props = {
        appName: client.appName,
        unreachable: state === 'unreachable',
        needsPassword: status ? status.password : true,
        needsUsername: !!status?.username,
        canSignIn: !!account && !!status?.signIn,
        onSignIn: () => { setNotice(null); setState('signin'); },
        notice,
        onRetry: () => { setState('checking'); void load(); },
        onSubmit: async (password, username) => {
            const result = await client.unlock(password, username);
            if (result.ok)
                setState('open');
            return result;
        },
    };
    return react_1.default.createElement(react_1.default.Fragment, null, renderScreen ? renderScreen(props) : react_1.default.createElement(DefaultSiteAccessScreen_1.DefaultSiteAccessScreen, { ...props, ...copy, look: look }));
}
