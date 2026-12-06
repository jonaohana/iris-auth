// Dev sign-in: pick a made-up trainer on the login screen instead of typing a
// real password, so every signed-in flow can be exercised on a developer's
// machine (by a person, a test run or an AI agent).
//
// It is OFF unless all of these hold:
//   - the app passes `config.devLogin.enabled` to <AuthProvider>,
//   - the bundle is a development build (__DEV__),
//   - on web, the page is served from this machine or the local network.
//
// A dev session never touches Firebase. Its "ID token" is unsigned, so an API
// that verifies tokens (anything deployed) rejects it. A local API only reads
// it under its own dev-trust rule (development, no Firebase credentials,
// loopback). The client flag alone therefore grants nothing.

import type { AuthUser } from '../types';

export interface DevPersona {
  /** Stable id; the uid is `dev-<key>`. */
  key: string;
  name: string;
  email: string;
  /** One short line shown on the button, e.g. what this account is for. */
  note?: string;
}

export interface DevLoginConfig {
  enabled: boolean;
  /** Who can be signed in as. Defaults to DEFAULT_DEV_PERSONAS. */
  personas?: DevPersona[];
}

/** Two trainers (so a trade, a bid or a message has someone on the other side) and an admin. */
export const DEFAULT_DEV_PERSONAS: DevPersona[] = [
  { key: 'trainer', name: 'Dev Trainer', email: 'dev-trainer@iris.test', note: 'Everyday account' },
  { key: 'rival', name: 'Dev Rival', email: 'dev-rival@iris.test', note: 'The other side of a trade or match' },
  { key: 'admin', name: 'Dev Admin', email: 'dev-admin@iris.test', note: 'Add this email as an admin locally' },
];

const PRIVATE_V4 = /^(?:10\.|127\.|192\.168\.|172\.(?:1[6-9]|2\d|3[01])\.)\d{1,3}(?:\.\d{1,3}){1,2}$/;

/** Is this hostname a developer's own machine or LAN (never a deployed site)? */
export function isLocalDevHost(host: string | null | undefined): boolean {
  if (!host) return false;
  const h = host.toLowerCase().replace(/^\[|\]$/g, '');
  if (h === 'localhost' || h === '::1') return true;
  if (h.endsWith('.localhost') || h.endsWith('.test')) return true;
  if (h.startsWith('local.')) return true; // hosts-file names such as local.<app>.com
  return PRIVATE_V4.test(h);
}

export function devLoginAllowed(o: { enabled?: boolean; isDevBuild: boolean; isWeb: boolean; host?: string | null }): boolean {
  if (!o.enabled || !o.isDevBuild) return false;
  return o.isWeb ? isLocalDevHost(o.host) : true;
}

export const devUid = (p: DevPersona): string => `dev-${p.key}`;

const b64url = (s: string): string => {
  const g = globalThis as any;
  const b64: string = typeof g.btoa === 'function' ? g.btoa(unescape(encodeURIComponent(s))) : g.Buffer.from(s, 'utf8').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

/** JWT-shaped, deliberately unsigned (`alg: none`): readable by a dev-trust API, worthless anywhere tokens are verified. */
export function makeDevIdToken(p: DevPersona, nowSec: number = Math.floor(Date.now() / 1000)): string {
  const header = { alg: 'none', typ: 'JWT' };
  const claims = { sub: devUid(p), user_id: devUid(p), email: p.email, email_verified: true, name: p.name, dev: true, iat: nowSec, exp: nowSec + 3600 };
  return `${b64url(JSON.stringify(header))}.${b64url(JSON.stringify(claims))}.dev`;
}

export function devAuthUser(p: DevPersona): AuthUser {
  return {
    uid: devUid(p),
    email: p.email,
    displayName: p.name,
    photoURL: null,
    phoneNumber: null,
    role: null,
    permissions: [],
    apps: {},
    tenants: {},
    claims: { dev: true },
  } as unknown as AuthUser;
}

// ── The current dev session (one per browser profile / app run) ─────────────
const STORAGE_KEY = 'iris-auth-dev-session';
let active: DevPersona | null = null;

function storage(): { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void } | null {
  try {
    const ls = (globalThis as any).localStorage;
    return ls && typeof ls.getItem === 'function' ? ls : null; // native: none, so the session lasts until reload
  } catch {
    return null;
  }
}

/** The saved persona key, if one of `personas` was signed in before. */
export function restoreDevSession(personas: DevPersona[]): DevPersona | null {
  const key = storage()?.getItem(STORAGE_KEY) ?? null;
  active = (key && personas.find((p) => p.key === key)) || null;
  return active;
}

export function setDevSession(p: DevPersona | null): void {
  active = p;
  const s = storage();
  try {
    if (p) s?.setItem(STORAGE_KEY, p.key);
    else s?.removeItem(STORAGE_KEY);
  } catch {
    // Private mode / storage full: the session still works until reload.
  }
}

/** A fresh token for the signed-in dev persona, or null when there is no dev session. */
export function getDevIdToken(): string | null {
  return active ? makeDevIdToken(active) : null;
}

/** Resolve what an app passed as `config.devLogin` for this bundle and page. */
export function resolveDevPersonas(cfg: DevLoginConfig | undefined, env: { isDevBuild: boolean; isWeb: boolean; host?: string | null }): DevPersona[] {
  if (!devLoginAllowed({ enabled: cfg?.enabled, ...env })) return [];
  return cfg?.personas?.length ? cfg.personas : DEFAULT_DEV_PERSONAS;
}
