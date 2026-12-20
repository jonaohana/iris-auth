/**
 * Firebase wiring for an app backend, without a dependency on firebase-admin (the app passes its own, lazily):
 *
 *   const fb = firebaseSiteAccess(async () => (await import('./lib/firebaseAdmin.js')).adminApp(), {
 *     app: 'pixitube', stage: env.STAGE, hasServiceAccount: !!env.FIREBASE_SERVICE_ACCOUNT_BASE64 });
 *   createSiteAccess({ ..., source: fb.source, verifyAccount: fb.verifyAccount });
 */
import { firestoreSource } from './remote.js';
export function firebaseSiteAccess(getApp, opts) {
    let appP = null;
    const app = () => (appP ??= getApp());
    return {
        // Reading Firestore needs the service account. Without one there is no panel side: SITE_PASSWORD only (and no
        // source, so an unreadable Firestore can never lock everyone out).
        source: opts.hasServiceAccount
            ? {
                async load() {
                    const a = await app();
                    return a ? firestoreSource(a.firestore(), opts.app, opts.stage).load() : null;
                },
            }
            : undefined,
        async verifyAccount(idToken) {
            const a = await app();
            if (!a)
                throw new Error('Firebase is not configured');
            const auth = a.auth();
            // With the service account: revocation checked and the user's CURRENT claims (a grant works without a token
            // refresh). Without: the token's own claims.
            const decoded = await auth.verifyIdToken(idToken, opts.hasServiceAccount);
            let claims = decoded;
            if (opts.hasServiceAccount) {
                const user = await auth.getUser(decoded.uid);
                if (user.disabled)
                    throw new Error('disabled account');
                claims = user.customClaims ?? null;
            }
            return { uid: decoded.uid, email: decoded.email ?? null, emailVerified: decoded.email_verified === true, claims };
        },
    };
}
