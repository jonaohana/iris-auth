import type { ReactNode } from 'react';
import { User } from 'firebase/auth';
import type { AppRole, TenantRole } from '../access/claims';

/**
 * A user's role. Kept as a `string` (not a hard union) so consuming apps can
 * define their own role sets. The common values are suggested for convenience,
 * but any string a custom claim carries is accepted.
 */
export type Role = 'admin' | 'user' | (string & {});

/** A granular permission string, e.g. `"billing.read"` or `"posts.publish"`. */
export type Permission = string;

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  phoneNumber?: string | null;
  /**
   * The user's primary role, read from the `role` custom claim on the Firebase
   * ID token. `null` when the user has no role claim yet.
   */
  role: Role | null;
  /**
   * Granular permissions, read from the `permissions` custom claim. Empty array
   * when the claim is absent. Use this when a single role isn't fine-grained
   * enough (see `hasPermission`).
   */
  permissions: Permission[];
  /** Per-app roles from the `apps` claim, e.g. `{ ganjahub: 'admin' }`. Empty when none. */
  apps: Record<string, AppRole>;
  /** Store / team roles from the `tenants` claim, keyed `<app>/<id>`. Empty when none. */
  tenants: Record<string, TenantRole>;
  /**
   * The full, raw custom-claims object from the ID token. Use this to read any
   * bespoke claim your backend sets beyond `role`/`permissions`.
   */
  claims: Record<string, any>;
}

export interface AuthConfig {
  /** Web: unused by the Firebase popup flow; kept for apps that need it elsewhere. */
  googleWebClientId?: string;
  /**
   * Native (iOS): the **iOS** OAuth client ID from Google Cloud, created for the
   * app's bundle identifier. Required for Google Sign-In on iOS.
   */
  googleIosClientId?: string;
  /**
   * Native (Android): the **Android** OAuth client ID from Google Cloud, created
   * for the app's package name + signing SHA-1. Required for Google Sign-In on Android.
   */
  googleAndroidClientId?: string;
  appleEnabled?: boolean;
  emailPasswordEnabled?: boolean;
  phoneEnabled?: boolean;
  /**
   * Native: the Facebook App ID. Required for Facebook Login on iOS / Android
   * (the host app must also register the `fb<APP_ID>` URL scheme).
   */
  facebookAppId?: string;
  /** Never needed on the client; kept for backwards compatibility. */
  facebookAppSecret?: string;
  /**
   * Native: override the OAuth redirect URI for Google. Defaults to
   * `<bundleId|package>:/oauthredirect`. Prefer `googleRedirectUri`.
   */
  redirectUri?: string;
  /** Native: override the Google redirect URI (default `<bundleId|package>:/oauthredirect`). */
  googleRedirectUri?: string;
  /** Native: override the Facebook redirect URI (default `fb<facebookAppId>://authorize`). */
  facebookRedirectUri?: string;
  /**
   * Roles that implicitly satisfy any `hasPermission` check (an "admin bypass").
   * A user whose `role` is in this list passes every permission check without
   * the permission needing to be listed in their `permissions` claim.
   * Defaults to `['admin']`. Pass `[]` to disable the bypass and require every
   * permission to be explicit.
   */
  superRoles?: Role[];
  /**
   * Dev sign-in: lets a developer pick a made-up account on the login screen
   * instead of typing a real password. Only takes effect in a development
   * build on a local address (see src/dev/devLogin.ts); ignored otherwise.
   */
  devLogin?: import('../dev/devLogin').DevLoginConfig;
  /**
   * Watch the signed-in user's Firestore `access/<uid>` record and refresh the ID token as soon as an admin changes
   * their roles (see accessDoc.ts). Default true; set false in an app that must not load Firestore.
   */
  watchAccess?: boolean;
}

export interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  error: string | null;
  signInWithGoogle: () => Promise<void>;
  signInWithApple: () => Promise<void>;
  signInWithFacebook: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string) => Promise<void>;
  signInWithPhone: (phoneNumber: string, appVerifier: any) => Promise<any>;
  verifyPhoneCode: (verificationId: string, code: string) => Promise<void>;
  signOut: () => Promise<void>;
  /**
   * Force-refresh the ID token and re-read custom claims into `user`. Call this
   * after your backend changes a user's role/permissions so the change takes
   * effect without the user signing out and back in.
   */
  refreshUser: () => Promise<void>;
  /**
   * True when the current user's `role` matches `role` (string) or is one of
   * `role` (array). Returns false when signed out.
   */
  hasRole: (role: Role | Role[]) => boolean;
  /**
   * True when the current user has the given permission. Pass an array to
   * require ALL of them. Users whose role is in `config.superRoles`
   * (default `['admin']`) pass automatically.
   */
  hasPermission: (permission: Permission | Permission[]) => boolean;
  /** True for `role: 'superadmin'`. */
  isSuperAdmin: () => boolean;
  /** True for a super admin, or when the user holds `min` (default `admin`) or higher on `app`. */
  hasAppRole: (app: string, min?: AppRole) => boolean;
  /** True for a super admin, or when the user holds `min` (default `staff`) or higher on that store / team. */
  hasTenantRole: (app: string, id: string, min?: TenantRole) => boolean;
  /** Accounts offered by dev sign-in. Empty unless `config.devLogin` is on in a local development build. */
  devPersonas: import('../dev/devLogin').DevPersona[];
  /** Sign in as one of `devPersonas` (no Firebase, no password). Throws when dev sign-in is off. */
  signInAsDev: (key: string) => Promise<void>;
}

export type AuthProviderId = 'google' | 'apple' | 'facebook' | 'email' | 'phone';
/** @deprecated Use {@link AuthProviderId}; kept for backwards compatibility. */
export type AuthProvider = AuthProviderId;

export type VantaEffectName =
  | 'birds' | 'waves' | 'fog' | 'net' | 'globe'
  | 'cells' | 'rings' | 'halo' | 'clouds' | 'clouds2'
  | 'trunk' | 'topology' | 'dots';

export interface VantaConfig {
  effect: VantaEffectName;
  /** Vanta effect options passed directly to the VANTA[EFFECT]() initialiser */
  options?: Record<string, unknown>;
}

/** Theme palette for UserBadge — every field optional, merged over green defaults. */
export interface UserBadgeColors {
  /** Pill background */
  background?: string;
  /** Pill background on hover/press */
  backgroundActive?: string;
  /** Pill border */
  border?: string;
  /** Online status dot */
  dot?: string;
  /** First-name text */
  name?: string;
  /** Chevron */
  chevron?: string;
  /** Initials avatar background */
  avatarBackground?: string;
  /** Initials avatar text */
  avatarText?: string;
  /** Dropdown background */
  menuBackground?: string;
  /** Dropdown border + divider */
  menuBorder?: string;
  /** Dropdown primary text */
  menuText?: string;
  /** Dropdown secondary text (email) */
  menuSecondaryText?: string;
  /** Dropdown item hover background */
  menuHover?: string;
  /** Log out item text */
  logoutText?: string;
  /** Status dot while logged out (the "Log in" pill). Default gray */
  loginDot?: string;
}

export interface UserBadgeProps {
  /** Pill height in px — set to the same size as neighbouring header icon buttons. Default 34 */
  size?: number;
  /** Show the user's first name. Default true */
  showName?: boolean;
  /** Show the dropdown chevron. Default true */
  showChevron?: boolean;
  /** Overrides the built-in dropdown: pressing the pill calls this instead */
  onPress?: () => void;
  /** Called after a successful sign-out from the dropdown */
  onSignOut?: () => void;
  /**
   * When provided, the badge renders a "Log in" pill while logged out and
   * pressing it calls this (e.g. navigate to your Login screen).
   * When omitted, the badge renders nothing while logged out.
   */
  onLogin?: () => void;
  /** Label for the logged-out pill. Default "Log in" */
  loginLabel?: string;
  /**
   * Overrides the avatar image. When set, this wins over the auth provider's
   * photoURL — use it to show the app's own uploaded profile photo instead of
   * the Google/Firebase one.
   */
  avatarUrl?: string | null;
  /** Theme colors so the badge matches the host app (incl. dark mode) */
  colors?: UserBadgeColors;
  /** Extra style for the outer container */
  style?: any;
}

export interface LoginScreenProps {
  onLoginSuccess?: () => void;
  /** Already signed in: the "Go to app" button. Defaults to onLoginSuccess; no button when neither is set. */
  onGoToApp?: () => void;
  showSignUp?: boolean;
  /** Web-only: animated Vanta.js background */
  vanta?: VantaConfig;
  /** Web-only: background image URL */
  backgroundImage?: string;
  /** Web-only: opacity of the login modal card (0-1), default 0.93 */
  modalOpacity?: number;
  /** Web-only: text color for header (title and subtitle) */
  headerTextColor?: string;
  /** Web-only: text color for footer links (sign up/phone toggle) */
  footerTextColor?: string;
  /** App name to display in welcome message, default "the Hub" */
  appName?: string;
  /**
   * Custom full-bleed background (web + native), e.g. a video layer. When set,
   * the screen container goes transparent, the form sits in a glass card
   * (modalOpacity applies), and `vanta` / `backgroundImage` are ignored.
   * Position it yourself (absolute / fixed fill).
   */
  background?: ReactNode;
  /** Rendered directly above the card (e.g. a logo) — used with `background`. */
  aboveCard?: ReactNode;
  /** Rendered directly below the card (e.g. privacy and terms links) — used with `background`. */
  belowCard?: ReactNode;
  /**
   * Native only: content that fills ALL the space above the card (e.g. an animated
   * hero + live feed). The card drops to the bottom in a compact form (tighter
   * title, buttons and inputs) so everything fits the screen without scrolling.
   * Needs `background`. Ignored on web.
   */
  fillAboveCard?: ReactNode;
  /** Space kept free below the compact card (e.g. a floating bottom nav). Default 20. */
  bottomInset?: number;
  /**
   * Web only: size the screen to exactly the visible viewport (100dvh) minus the
   * host's fixed chrome, and never scroll. `top` / `bottom` = px covered by a
   * fixed header / bottom nav. Use with `compactCard` on phones.
   * With `vanta` (a full-window background) the same numbers keep the card clear
   * of that chrome instead: it centres in the space between and scrolls when taller.
   */
  fitViewport?: { top?: number; bottom?: number };
  /**
   * Tighter card (smaller title, one row of icon-only social buttons, 42px
   * buttons/inputs, tighter links) — what native gets with `fillAboveCard`,
   * available on web for short / narrow screens.
   */
  compactCard?: boolean;
  /** Words on the button that opens the email form. Default "Log in with email / password", which wraps on a narrow phone. */
  emailTitle?: string;
  /** Shows "Forgot your password?" under the password box: send the email with the link (Firebase sendPasswordResetEmail). Off when not given. */
  onForgotPassword?: (email: string) => Promise<void>;
  /** Card background (any CSS color) — overrides the white modalOpacity card. */
  cardColor?: string;
  /** Translucent box color (any CSS color, e.g. 'rgba(0,0,0,0.45)') drawn behind title, divider text and links — use with light header/footer text colors on a see-through card. */
  textBackdropColor?: string;
  /** Soft dark text-shadow color (e.g. 'rgba(0,0,0,0.65)') on title, divider text and links — a lighter alternative to textBackdropColor. */
  textShadowColor?: string;
  /** The app's own colours for buttons, inputs and text (components/loginLook.ts). Unset = the default look. */
  look?: import('../components/loginLook').LoginLook;
  /**
   * Emergency (break-glass) sign-in for when Firebase is down: three quick taps on the page background reveal a form
   * (email, password, authenticator code) that calls this. Omit it and the taps do nothing. The security is all on the
   * server (`createBreakGlass` in @iris/site-access-server); the hidden tap only keeps the form out of sight.
   */
  emergencyLogin?: import('../components/EmergencyLogin').EmergencyLoginHandler;
}
