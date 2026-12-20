/**
 * Firebase wiring for an app backend, without a dependency on firebase-admin (the app passes its own, lazily):
 *
 *   const fb = firebaseSiteAccess(async () => (await import('./lib/firebaseAdmin.js')).adminApp(), {
 *     app: 'pixitube', stage: env.STAGE, hasServiceAccount: !!env.FIREBASE_SERVICE_ACCOUNT_BASE64 });
 *   createSiteAccess({ ..., source: fb.source, verifyAccount: fb.verifyAccount });
 */
import { type FirestoreLike, type SiteAccessSource, type SiteAccount } from './remote.js';
export interface FirebaseAppLike {
    firestore(): FirestoreLike;
    auth(): {
        verifyIdToken(token: string, checkRevoked?: boolean): Promise<{
            uid: string;
            email?: string;
            email_verified?: boolean;
            [claim: string]: unknown;
        }>;
        getUser(uid: string): Promise<{
            customClaims?: Record<string, unknown> | null;
            disabled?: boolean;
        }>;
    };
}
export declare function firebaseSiteAccess(getApp: () => Promise<FirebaseAppLike | null>, opts: {
    app: string;
    stage: string;
    hasServiceAccount: boolean;
}): {
    source?: SiteAccessSource;
    verifyAccount: (idToken: string) => Promise<SiteAccount>;
};
//# sourceMappingURL=firebase.d.ts.map