import { AppRole } from './claims';
export declare const ACCESS_COLLECTION = "access";
/** Claim holding the record's revision, so clients can tell their token is behind. */
export declare const ACCESS_REV_CLAIM = "arev";
export declare const OWNER_CLAIM = "owner";
/**
 * Break-glass owners: always owner + super admin, whatever Firestore says, so a Firestore outage, a wiped
 * collection or a bad edit can never lock them out. Kept in code on purpose (not in Firestore).
 */
export declare const BREAK_GLASS_OWNER_EMAILS: readonly string[];
export declare const isBreakGlassEmail: (email: string | null | undefined) => boolean;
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
export declare const EMPTY_ACCESS: AccessDoc;
/** Normalise a raw Firestore record, dropping anything malformed. `null` for a missing record. */
export declare function parseAccessDoc(raw: Record<string, any> | null | undefined): AccessDoc | null;
/** The access a record (plus the break-glass list) actually grants. */
export declare function effectiveAccess(doc: AccessDoc | null, email: string | null | undefined): {
    owner: boolean;
    superadmin: boolean;
    apps: Record<string, AppRole>;
};
/**
 * The custom claims a user should have, given their record and their current claims. Everything the record doesn't
 * manage is kept. A missing record means "no admin access" (except break-glass owners).
 */
export declare function claimsFromAccessDoc(doc: AccessDoc | null, existing: Record<string, any> | null | undefined, email: string | null | undefined, rev?: number): Record<string, any>;
/** True when the claims differ in anything but `arev`. */
export declare function claimsDiffer(a: Record<string, any> | null | undefined, b: Record<string, any> | null | undefined): boolean;
/** True when `after` grants less admin access than `before` (sessions should then be revoked). */
export declare function accessReduced(before: Record<string, any> | null | undefined, after: Record<string, any> | null | undefined): boolean;
export interface SyncPlan {
    /** Claims to write, or null when nothing changes. */
    claims: Record<string, any> | null;
    /** The record's new `rev` (bumped only when the claims change). */
    rev: number;
    /** End the user's sessions (refresh tokens) because access went down. */
    revoke: boolean;
}
/** What the sync function does for one record write. Throws when the claims would be too large for Firebase. */
export declare function planSync(doc: AccessDoc | null, existing: Record<string, any> | null | undefined, email: string | null | undefined): SyncPlan;
/** A record built from a user's current claims: used to import admins set up before Firestore was the source. */
export declare function accessDocFromClaims(claims: Record<string, any> | null | undefined, email: string | null): AccessDoc;
/** The editable part of a record. */
export interface AccessEdit {
    owner?: boolean;
    superadmin?: boolean;
    apps?: Record<string, AppRole | null>;
}
export interface Editor {
    uid: string;
    owner: boolean;
    superadmin: boolean;
}
/** Shape check for an edit sent by a client. */
export declare function validateAccessEdit(edit: AccessEdit): string | null;
/**
 * May `editor` change `target` (current record, possibly null) with `edit`?
 *  - Owners: anything, except removing their own owner or super admin flag (no self-lockout).
 *  - Super admins: app roles of anyone who is not an owner or super admin; they cannot grant or remove super admin
 *    or owner. (Only owners manage the people who manage everything.)
 *  - Nobody else may edit.
 */
export declare function authorizeAccessEdit(editor: Editor, targetUid: string, target: AccessDoc | null, edit: AccessEdit): string | null;
/** Apply an edit to a record (null = new record). Clears `superadmin` when `owner` goes on and keeps them consistent. */
export declare function applyAccessEdit(target: AccessDoc | null, edit: AccessEdit): AccessDoc;
/** True when a record grants nothing (it can be deleted). */
export declare const grantsNothing: (d: AccessDoc | null) => boolean;
//# sourceMappingURL=accessDoc.d.ts.map