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
exports.useAccessRevWatch = useAccessRevWatch;
const react_1 = require("react");
const accessDoc_1 = require("../access/accessDoc");
/**
 * Instant role changes. Watches the signed-in user's own Firestore record (`access/<uid>`, readable only by them)
 * and calls `refresh` (a forced ID-token refresh) as soon as the record's `rev` is newer than the token's `arev`
 * claim, i.e. the sync function has just written new claims. A removed record also triggers one refresh.
 * Missing permission or Firestore being unavailable only logs once: roles then update on the hourly token refresh.
 */
function useAccessRevWatch(auth, uid, claims, refresh, enabled = true) {
    const tokenRev = (0, react_1.useRef)(0);
    tokenRev.current = Number(claims?.[accessDoc_1.ACCESS_REV_CLAIM]) || 0;
    const refreshRef = (0, react_1.useRef)(refresh);
    refreshRef.current = refresh;
    (0, react_1.useEffect)(() => {
        if (!enabled || !uid)
            return undefined;
        let unsub;
        let cancelled = false;
        let asked = -1;
        (async () => {
            try {
                const fs = await Promise.resolve().then(() => __importStar(require('firebase/firestore')));
                if (cancelled)
                    return;
                const db = fs.getFirestore(auth.app);
                unsub = fs.onSnapshot(fs.doc(db, accessDoc_1.ACCESS_COLLECTION, uid), (snap) => {
                    const rev = snap.exists() ? Number(snap.data()?.rev) || 0 : 0;
                    const behind = snap.exists() ? rev > tokenRev.current : tokenRev.current > 0;
                    if (!behind || asked === rev)
                        return;
                    asked = rev; // one refresh per revision, even if it fails
                    refreshRef.current().catch((err) => console.warn('[@iris/auth] Could not refresh roles:', err?.message ?? err));
                }, (err) => console.warn('[@iris/auth] Not watching access record (roles refresh hourly instead):', err?.message ?? err));
            }
            catch (err) {
                console.warn('[@iris/auth] Firestore unavailable, roles refresh hourly:', err?.message ?? err);
            }
        })();
        return () => { cancelled = true; unsub?.(); };
    }, [auth, uid, enabled]);
}
