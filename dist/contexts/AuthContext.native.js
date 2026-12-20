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
exports.useAuth = exports.AuthProvider = void 0;
const react_1 = __importStar(require("react"));
const auth_1 = require("firebase/auth");
const authService_native_1 = require("../services/authService.native");
const useAccessRevWatch_1 = require("./useAccessRevWatch");
const roleHelpers_1 = require("./roleHelpers");
const claims_1 = require("../access/claims");
const devLogin_1 = require("../dev/devLogin");
/**
 * Build an AuthUser from a Firebase user, reading role/permissions from its ID
 * token custom claims. `forceRefresh` re-fetches the token from the server so
 * newly-assigned claims are picked up immediately.
 */
async function toAuthUser(firebaseUser, forceRefresh = false) {
    let claims = {};
    try {
        const tokenResult = await firebaseUser.getIdTokenResult(forceRefresh);
        claims = tokenResult.claims || {};
    }
    catch (err) {
        console.error('[@iris/auth] Failed to read ID token claims:', err);
    }
    const { role, permissions } = (0, roleHelpers_1.extractRoleInfo)(claims);
    const { apps, tenants } = (0, claims_1.parseClaims)(claims);
    return {
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        displayName: firebaseUser.displayName,
        photoURL: firebaseUser.photoURL,
        phoneNumber: firebaseUser.phoneNumber,
        role,
        permissions,
        apps,
        tenants,
        claims,
    };
}
/** The signed-in user's claims in the shape the access helpers take (null when signed out). */
const accessOf = (u) => u ? { role: u.role, apps: u.apps, tenants: u.tenants, permissions: u.permissions } : null;
const AuthContext = (0, react_1.createContext)(undefined);
const AuthProvider = ({ auth: authProp, config, children }) => {
    // Lazy load default auth only if not provided
    const [auth] = (0, react_1.useState)(() => {
        if (authProp)
            return authProp;
        // Only import and initialize if no auth provided
        const { auth: defaultAuth } = require('../config/firebase.native');
        return defaultAuth;
    });
    // Dev sign-in (off unless the app opts in, in a development build on a local address).
    const [devPersonas] = (0, react_1.useState)(() => (0, devLogin_1.resolveDevPersonas)(config.devLogin, {
        isDevBuild: typeof __DEV__ !== 'undefined' && __DEV__,
        isWeb: false,
        host: null,
    }));
    const [devPersona, setDevPersona] = (0, react_1.useState)(() => (devPersonas.length ? (0, devLogin_1.restoreDevSession)(devPersonas) : null));
    const [firebaseUser, setUser] = (0, react_1.useState)(null);
    // A dev session stands in for the Firebase user everywhere the app reads `user`.
    const user = devPersona ? (0, devLogin_1.devAuthUser)(devPersona) : firebaseUser;
    const [loading, setLoading] = (0, react_1.useState)(true);
    const [error, setError] = (0, react_1.useState)(null);
    const [authService] = (0, react_1.useState)(() => new authService_native_1.AuthService(auth, config));
    (0, react_1.useEffect)(() => {
        // Add a small delay to ensure Firebase is fully initialized
        let unsubscribe;
        const setupAuthListener = async () => {
            try {
                // Wait a tick to ensure auth is ready
                await new Promise(resolve => setTimeout(resolve, 100));
                unsubscribe = (0, auth_1.onAuthStateChanged)(auth, async (firebaseUser) => {
                    if (firebaseUser) {
                        const authUser = await toAuthUser(firebaseUser);
                        // Log everything we know about the authenticated user
                        console.log('[@iris/auth] Signed in \u2014 user info:', {
                            uid: firebaseUser.uid,
                            email: firebaseUser.email,
                            emailVerified: firebaseUser.emailVerified,
                            displayName: firebaseUser.displayName,
                            photoURL: firebaseUser.photoURL,
                            phoneNumber: firebaseUser.phoneNumber,
                            isAnonymous: firebaseUser.isAnonymous,
                            providers: firebaseUser.providerData.map((p) => p.providerId),
                            createdAt: firebaseUser.metadata?.creationTime,
                            lastSignInAt: firebaseUser.metadata?.lastSignInTime,
                            role: authUser.role,
                            permissions: authUser.permissions,
                        });
                        setUser(authUser);
                    }
                    else {
                        console.log('[@iris/auth] Signed out \u2014 no user');
                        setUser(null);
                    }
                    setLoading(false);
                });
            }
            catch (err) {
                console.error('Error setting up auth listener:', err);
                setLoading(false);
            }
        };
        setupAuthListener();
        return () => {
            if (unsubscribe) {
                unsubscribe();
            }
        };
    }, []);
    const handleAuth = async (authFn) => {
        try {
            setError(null);
            await authFn();
        }
        catch (err) {
            const errorMessage = err.message || 'Authentication failed';
            setError(errorMessage);
            throw err;
        }
    };
    const superRoles = config.superRoles ?? roleHelpers_1.DEFAULT_SUPER_ROLES;
    const refreshUser = async () => {
        const current = auth.currentUser;
        if (!current) {
            setUser(null);
            return;
        }
        const authUser = await toAuthUser(current, /* forceRefresh */ true);
        setUser(authUser);
    };
    // Instant role changes: refresh the token when an admin edits this user's access record.
    (0, useAccessRevWatch_1.useAccessRevWatch)(auth, firebaseUser?.uid, firebaseUser?.claims, refreshUser, config.watchAccess !== false);
    const value = {
        user,
        loading: devPersona ? false : loading,
        error,
        signInWithGoogle: () => handleAuth(() => authService.signInWithGoogle()),
        signInWithApple: () => handleAuth(() => authService.signInWithApple()),
        signInWithFacebook: () => handleAuth(() => authService.signInWithFacebook()),
        signInWithEmail: (email, password) => handleAuth(() => authService.signInWithEmail(email, password)),
        signUpWithEmail: (email, password) => handleAuth(() => authService.signUpWithEmail(email, password)),
        // Phone auth is not implemented in the native auth service; provide
        // typed stubs so the context value satisfies AuthContextValue.
        signInWithPhone: async () => {
            throw new Error('Phone sign-in is not supported on native in @iris/auth.');
        },
        verifyPhoneCode: async () => {
            throw new Error('Phone verification is not supported on native in @iris/auth.');
        },
        signOut: async () => {
            if (devPersona) {
                (0, devLogin_1.setDevSession)(null);
                setDevPersona(null);
                return;
            }
            await handleAuth(() => authService.signOut());
        },
        devPersonas,
        signInAsDev: async (key) => {
            const persona = devPersonas.find((p) => p.key === key);
            if (!persona)
                throw new Error('Dev sign-in is not available here.');
            setError(null);
            (0, devLogin_1.setDevSession)(persona);
            setDevPersona(persona);
        },
        refreshUser,
        hasRole: (role) => (0, roleHelpers_1.checkRole)(user, role),
        hasPermission: (permission) => (0, roleHelpers_1.checkPermission)(user, permission, superRoles),
        isSuperAdmin: () => (0, claims_1.isSuperAdmin)(accessOf(user)),
        hasAppRole: (app, min) => (0, claims_1.hasAppRole)(accessOf(user), app, min),
        hasTenantRole: (app, id, min) => (0, claims_1.hasTenantRole)(accessOf(user), app, id, min),
    };
    return react_1.default.createElement(AuthContext.Provider, { value: value }, children);
};
exports.AuthProvider = AuthProvider;
const useAuth = () => {
    const context = (0, react_1.useContext)(AuthContext);
    if (context === undefined) {
        throw new Error('useAuth must be used within an AuthProvider');
    }
    return context;
};
exports.useAuth = useAuth;
