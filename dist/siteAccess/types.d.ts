import type { ReactNode } from 'react';
import type { UnlockResult } from './pure';
/** What the gate hands to a splash (the default one or the app's own `renderScreen`). */
export interface SiteAccessScreenProps {
    appName: string;
    /** The API didn't answer: show a retry instead of the form. */
    unreachable: boolean;
    /** Show the password form (the control panel may allow listed accounts only). */
    needsPassword: boolean;
    /** The site also asks a username. */
    needsUsername: boolean;
    /** Offer "Sign in with your account" (listed emails and app admins). */
    canSignIn: boolean;
    onSignIn: () => void;
    /** A line to show above the form, e.g. after a sign-in with an account that isn't allowed. */
    notice: string | null;
    onRetry: () => void;
    onSubmit: (password: string, username?: string) => Promise<UnlockResult>;
}
/**
 * The "sign in instead" side: a Firebase account. `firebaseSiteAccount()` builds one from the app's Firebase auth and
 * the iris sign-in; an app can also supply its own.
 */
export interface SiteAccessAccount {
    /** The signed-in user's ID token, or null when nobody is signed in (wait for a restored session first). */
    getIdToken(): Promise<string | null>;
    /** Called whenever the signed-in user (or their token) changes. Returns an unsubscribe. */
    onChange(listener: () => void): () => void;
    /** The sign-in screen shown when the visitor picks "Sign in with your account". */
    renderSignIn(props: {
        appName: string;
        onCancel: () => void;
    }): ReactNode;
    /** Sign the account out (after it turned out not to be allowed). */
    signOut?(): Promise<void>;
}
//# sourceMappingURL=types.d.ts.map