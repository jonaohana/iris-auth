import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { onAuthStateChanged, User, Auth } from 'firebase/auth';
import { AuthService } from '../services/authService.native';
import { AuthContextValue, AuthUser, AuthConfig, Role, Permission } from '../types';
import { useAccessRevWatch } from './useAccessRevWatch';
import { extractRoleInfo, checkRole, checkPermission, DEFAULT_SUPER_ROLES } from './roleHelpers';
import { AccessClaims, parseClaims, isSuperAdmin, hasAppRole, hasTenantRole } from '../access/claims';
import { DevPersona, devAuthUser, resolveDevPersonas, restoreDevSession, setDevSession } from '../dev/devLogin';

// Set by the bundler: true in a development build, false in a release build.
declare const __DEV__: boolean;

/**
 * Build an AuthUser from a Firebase user, reading role/permissions from its ID
 * token custom claims. `forceRefresh` re-fetches the token from the server so
 * newly-assigned claims are picked up immediately.
 */
async function toAuthUser(firebaseUser: User, forceRefresh = false): Promise<AuthUser> {
  let claims: Record<string, any> = {};
  try {
    const tokenResult = await firebaseUser.getIdTokenResult(forceRefresh);
    claims = (tokenResult.claims as Record<string, any>) || {};
  } catch (err) {
    console.error('[@iris/auth] Failed to read ID token claims:', err);
  }
  const { role, permissions } = extractRoleInfo(claims);
  const { apps, tenants } = parseClaims(claims);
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
const accessOf = (u: AuthUser | null): AccessClaims | null =>
  u ? { role: u.role, apps: u.apps, tenants: u.tenants, permissions: u.permissions } : null;

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

interface AuthProviderProps {
  auth?: Auth;
  config: AuthConfig;
  children: ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ auth: authProp, config, children }) => {
  // Lazy load default auth only if not provided
  const [auth] = useState(() => {
    if (authProp) return authProp;
    // Only import and initialize if no auth provided
    const { auth: defaultAuth } = require('../config/firebase.native');
    return defaultAuth;
  });
  // Dev sign-in (off unless the app opts in, in a development build on a local address).
  const [devPersonas] = useState<DevPersona[]>(() => resolveDevPersonas(config.devLogin, {
    isDevBuild: typeof __DEV__ !== 'undefined' && __DEV__,
    isWeb: false,
    host: null,
  }));
  const [devPersona, setDevPersona] = useState<DevPersona | null>(() => (devPersonas.length ? restoreDevSession(devPersonas) : null));
  const [firebaseUser, setUser] = useState<AuthUser | null>(null);
  // A dev session stands in for the Firebase user everywhere the app reads `user`.
  const user = devPersona ? devAuthUser(devPersona) : firebaseUser;
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authService] = useState(() => new AuthService(auth, config));

  useEffect(() => {
    // Add a small delay to ensure Firebase is fully initialized
    let unsubscribe: (() => void) | undefined;
    
    const setupAuthListener = async () => {
      try {
        // Wait a tick to ensure auth is ready
        await new Promise(resolve => setTimeout(resolve, 100));
        
        unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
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
          } else {
            console.log('[@iris/auth] Signed out \u2014 no user');
            setUser(null);
          }
          setLoading(false);
        });
      } catch (err) {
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

  const handleAuth = async (authFn: () => Promise<any>) => {
    try {
      setError(null);
      await authFn();
    } catch (err: any) {
      const errorMessage = err.message || 'Authentication failed';
      setError(errorMessage);
      throw err;
    }
  };

  const superRoles = config.superRoles ?? DEFAULT_SUPER_ROLES;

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
  useAccessRevWatch(auth, firebaseUser?.uid, firebaseUser?.claims, refreshUser, config.watchAccess !== false);

  const value: AuthContextValue = {
    user,
    loading: devPersona ? false : loading,
    error,
    signInWithGoogle: () => handleAuth(() => authService.signInWithGoogle()),
    signInWithApple: () => handleAuth(() => authService.signInWithApple()),
    signInWithFacebook: () => handleAuth(() => authService.signInWithFacebook()),
    signInWithEmail: (email, password) =>
      handleAuth(() => authService.signInWithEmail(email, password)),
    signUpWithEmail: (email, password) =>
      handleAuth(() => authService.signUpWithEmail(email, password)),
    // Phone auth is not implemented in the native auth service; provide
    // typed stubs so the context value satisfies AuthContextValue.
    signInWithPhone: async () => {
      throw new Error('Phone sign-in is not supported on native in @iris/auth.');
    },
    verifyPhoneCode: async () => {
      throw new Error('Phone verification is not supported on native in @iris/auth.');
    },
    signOut: async () => {
      if (devPersona) { setDevSession(null); setDevPersona(null); return; }
      await handleAuth(() => authService.signOut());
    },
    devPersonas,
    signInAsDev: async (key) => {
      const persona = devPersonas.find((p) => p.key === key);
      if (!persona) throw new Error('Dev sign-in is not available here.');
      setError(null);
      setDevSession(persona);
      setDevPersona(persona);
    },
    refreshUser,
    hasRole: (role) => checkRole(user, role),
    hasPermission: (permission) => checkPermission(user, permission, superRoles),
    isSuperAdmin: () => isSuperAdmin(accessOf(user)),
    hasAppRole: (app, min) => hasAppRole(accessOf(user), app, min),
    hasTenantRole: (app, id, min) => hasTenantRole(accessOf(user), app, id, min),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
