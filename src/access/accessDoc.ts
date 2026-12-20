// ============================================================================
// Admin access records: Firestore `access/<uid>` in the shared iris Firebase project (iris-ef1ed) is the source of
// truth for who administers what. iris-control edits these records; the `syncAccessClaims` Cloud Function copies each
// one into the user's custom claims so every app reads roles from the signed ID token (no Firestore read per request).
//
//   access/<uid>  { email, owner?, superadmin?, apps?: { pixitube: 'admin', hermes: 'viewer' }, rev, updatedAt, ... }
//
// Claims written from a record:   role 'superadmin' (owner or superadmin) · owner: true · apps: {...} · arev: <rev>
// Store / team roles (tenants), permissions and every other claim are left as they are: those belong to each app.
// `arev` lets a signed-in client spot a newer record (doc.rev > token.arev) and refresh its token at once.
//
// Pure: no Firebase imports. Used by the Cloud Function, iris-control's API and the client listener.
// ============================================================================
import { AppRole, CLAIMS_MAX_BYTES, NAME_RE, SUPER_ADMIN_ROLE, appRank, claimsBytes, isAppRole } from './claims';

export const ACCESS_COLLECTION = 'access';
/** Claim holding the record's revision, so clients can tell their token is behind. */
export const ACCESS_REV_CLAIM = 'arev';
export const OWNER_CLAIM = 'owner';

/**
 * Break-glass owners: always owner + super admin, whatever Firestore says, so a Firestore outage, a wiped
 * collection or a bad edit can never lock them out. Kept in code on purpose (not in Firestore).
 */
export const BREAK_GLASS_OWNER_EMAILS: readonly string[] = ['jona@jonaohana.com'];

export const isBreakGlassEmail = (email: string | null | undefined): boolean =>
  !!email && BREAK_GLASS_OWNER_EMAILS.includes(email.trim().toLowerCase());

export interface AccessDoc {
  email: string | null;
  /** Owners can grant and remove super admins and other owners. Implies super admin. */
  owner: boolean;
  superadmin: boolean;
  apps: Record<string, AppRole>;
  rev: number;
  updatedAt: number | null;
  updatedBy: string | null;
  note: string | null;
}

export const EMPTY_ACCESS: AccessDoc = {
  email: null, owner: false, superadmin: false, apps: {}, rev: 0, updatedAt: null, updatedBy: null, note: null,
};

/** Normalise a raw Firestore record, dropping anything malformed. `null` for a missing record. */
export function parseAccessDoc(raw: Record<string, any> | null | undefined): AccessDoc | null {
  if (!raw || typeof raw !== 'object') return null;
  const apps: Record<string, AppRole> = {};
  if (raw.apps && typeof raw.apps === 'object') {
    for (const [k, v] of Object.entries(raw.apps)) if (NAME_RE.test(k) && isAppRole(v)) apps[k] = v;
  }
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const str = (v: unknown) => (typeof v === 'string' && v ? v : null);
  return {
    email: str(raw.email)?.toLowerCase() ?? null,
    owner: raw.owner === true,
    superadmin: raw.superadmin === true || raw.owner === true,
    apps,
    rev: num(raw.rev) ?? 0,
    updatedAt: num(raw.updatedAt),
    updatedBy: str(raw.updatedBy),
    note: str(raw.note),
  };
}

/** The access a record (plus the break-glass list) actually grants. */
export function effectiveAccess(doc: AccessDoc | null, email: string | null | undefined): { owner: boolean; superadmin: boolean; apps: Record<string, AppRole> } {
  const glass = isBreakGlassEmail(email ?? doc?.email);
  const owner = glass || !!doc?.owner;
  return { owner, superadmin: owner || !!doc?.superadmin, apps: { ...(doc?.apps ?? {}) } };
}

const MANAGED_ROLES = [SUPER_ADMIN_ROLE, 'admin'];

/**
 * The custom claims a user should have, given their record and their current claims. Everything the record doesn't
 * manage is kept. A missing record means "no admin access" (except break-glass owners).
 */
export function claimsFromAccessDoc(
  doc: AccessDoc | null,
  existing: Record<string, any> | null | undefined,
  email: string | null | undefined,
  rev: number = doc?.rev ?? 0,
): Record<string, any> {
  const next: Record<string, any> = { ...(existing || {}) };
  const eff = effectiveAccess(doc, email);
  if (eff.superadmin) next.role = SUPER_ADMIN_ROLE;
  else if (typeof next.role === 'string' && MANAGED_ROLES.includes(next.role)) next.role = 'user';
  if (eff.owner) next[OWNER_CLAIM] = true; else delete next[OWNER_CLAIM];
  if (Object.keys(eff.apps).length) next.apps = eff.apps; else delete next.apps;
  if (doc) next[ACCESS_REV_CLAIM] = rev; else delete next[ACCESS_REV_CLAIM];
  return next;
}

/** Stable JSON (sorted keys) so two claim objects can be compared. */
function stable(v: unknown): string {
  if (Array.isArray(v)) return '[' + v.map(stable).join(',') + ']';
  if (v && typeof v === 'object') {
    return '{' + Object.keys(v as object).sort().map((k) => JSON.stringify(k) + ':' + stable((v as any)[k])).join(',') + '}';
  }
  return JSON.stringify(v);
}

/** True when the claims differ in anything but `arev`. */
export function claimsDiffer(a: Record<string, any> | null | undefined, b: Record<string, any> | null | undefined): boolean {
  const strip = (c: Record<string, any> | null | undefined) => { const { [ACCESS_REV_CLAIM]: _r, ...rest } = c || {}; return rest; };
  return stable(strip(a)) !== stable(strip(b));
}

/** True when `after` grants less admin access than `before` (sessions should then be revoked). */
export function accessReduced(before: Record<string, any> | null | undefined, after: Record<string, any> | null | undefined): boolean {
  const b = before || {};
  const a = after || {};
  const rank = (r: unknown) => (r === SUPER_ADMIN_ROLE ? 2 : r === 'admin' ? 1 : 0);
  if (rank(a.role) < rank(b.role)) return true;
  if (b[OWNER_CLAIM] === true && a[OWNER_CLAIM] !== true) return true;
  for (const [app, r] of Object.entries((b.apps || {}) as Record<string, unknown>)) {
    if (!isAppRole(r)) continue;
    const now = (a.apps || {})[app];
    if (!isAppRole(now) || appRank(now) < appRank(r)) return true;
  }
  return false;
}

export interface SyncPlan {
  /** Claims to write, or null when nothing changes. */
  claims: Record<string, any> | null;
  /** The record's new `rev` (bumped only when the claims change). */
  rev: number;
  /** End the user's sessions (refresh tokens) because access went down. */
  revoke: boolean;
}

/** What the sync function does for one record write. Throws when the claims would be too large for Firebase. */
export function planSync(doc: AccessDoc | null, existing: Record<string, any> | null | undefined, email: string | null | undefined): SyncPlan {
  const current = doc?.rev ?? 0;
  const desired = claimsFromAccessDoc(doc, existing, email, current);
  if (!claimsDiffer(desired, existing) && (!doc || (existing || {})[ACCESS_REV_CLAIM] === current)) {
    return { claims: null, rev: current, revoke: false };
  }
  const rev = doc ? current + 1 : current;
  const claims = claimsFromAccessDoc(doc, existing, email, rev);
  const size = claimsBytes(claims);
  if (size > CLAIMS_MAX_BYTES) throw new Error('Claims would use ' + size + ' of ' + CLAIMS_MAX_BYTES + ' bytes.');
  return { claims, rev, revoke: accessReduced(existing, claims) };
}

/** A record built from a user's current claims: used to import admins set up before Firestore was the source. */
export function accessDocFromClaims(claims: Record<string, any> | null | undefined, email: string | null): AccessDoc {
  const c = claims || {};
  const apps: Record<string, AppRole> = {};
  for (const [k, v] of Object.entries((c.apps || {}) as Record<string, unknown>)) if (NAME_RE.test(k) && isAppRole(v)) apps[k] = v;
  return {
    ...EMPTY_ACCESS,
    email: email?.toLowerCase() ?? null,
    owner: c[OWNER_CLAIM] === true,
    superadmin: c.role === SUPER_ADMIN_ROLE || c.role === 'admin' || c[OWNER_CLAIM] === true,
    apps,
  };
}

/** The editable part of a record. */
export interface AccessEdit { owner?: boolean; superadmin?: boolean; apps?: Record<string, AppRole | null> }

export interface Editor { uid: string; owner: boolean; superadmin: boolean }

/** Shape check for an edit sent by a client. */
export function validateAccessEdit(edit: AccessEdit): string | null {
  if (!edit || typeof edit !== 'object') return 'Missing change.';
  if (edit.owner !== undefined && typeof edit.owner !== 'boolean') return 'owner must be true or false.';
  if (edit.superadmin !== undefined && typeof edit.superadmin !== 'boolean') return 'superadmin must be true or false.';
  for (const [app, r] of Object.entries(edit.apps ?? {})) {
    if (!NAME_RE.test(app)) return 'Invalid app name: ' + app;
    if (r !== null && !isAppRole(r)) return 'Invalid role for ' + app + '.';
  }
  return null;
}

/**
 * May `editor` change `target` (current record, possibly null) with `edit`?
 *  - Owners: anything, except removing their own owner or super admin flag (no self-lockout).
 *  - Super admins: app roles of anyone who is not an owner or super admin; they cannot grant or remove super admin
 *    or owner. (Only owners manage the people who manage everything.)
 *  - Nobody else may edit.
 */
export function authorizeAccessEdit(editor: Editor, targetUid: string, target: AccessDoc | null, edit: AccessEdit): string | null {
  const bad = validateAccessEdit(edit);
  if (bad) return bad;
  const self = editor.uid === targetUid;
  if (editor.owner) {
    if (self && (edit.owner === false || edit.superadmin === false)) return 'You cannot remove your own owner or super admin access.';
    return null;
  }
  if (!editor.superadmin) return 'Only owners and super admins can manage admins.';
  if (edit.owner !== undefined || edit.superadmin !== undefined) return 'Only an owner can grant or remove super admin and owner.';
  if (target && (target.owner || target.superadmin) && !self) return 'Only an owner can change another super admin.';
  return null;
}

/** Apply an edit to a record (null = new record). Clears `superadmin` when `owner` goes on and keeps them consistent. */
export function applyAccessEdit(target: AccessDoc | null, edit: AccessEdit): AccessDoc {
  const next: AccessDoc = { ...(target ?? EMPTY_ACCESS), apps: { ...(target?.apps ?? {}) } };
  if (edit.owner !== undefined) next.owner = edit.owner;
  if (edit.superadmin !== undefined) next.superadmin = edit.superadmin;
  if (next.owner) next.superadmin = true;
  for (const [app, r] of Object.entries(edit.apps ?? {})) {
    if (r === null) delete next.apps[app]; else next.apps[app] = r;
  }
  return next;
}

/** True when a record grants nothing (it can be deleted). */
export const grantsNothing = (d: AccessDoc | null): boolean => !d || (!d.owner && !d.superadmin && !Object.keys(d.apps).length);
