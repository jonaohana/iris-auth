import { type Auth } from 'firebase/auth';
import type { AuthConfig, LoginScreenProps } from '../types';
import type { SiteAccessAccount } from './types';
/**
 * The "sign in instead" side of the site password, with the shared iris sign-in (Google, Apple, email, phone) against
 * the app's Firebase `auth`. Pass the same `config` the app gives AuthProvider, and LoginScreen props for its look.
 */
export declare function firebaseSiteAccount(auth: Auth, config: AuthConfig, loginProps?: Partial<LoginScreenProps>): SiteAccessAccount;
//# sourceMappingURL=firebaseSiteAccount.d.ts.map