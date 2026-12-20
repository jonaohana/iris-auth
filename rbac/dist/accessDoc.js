"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.grantsNothing = exports.EMPTY_ACCESS = exports.isBreakGlassEmail = exports.BREAK_GLASS_OWNER_EMAILS = exports.OWNER_CLAIM = exports.ACCESS_REV_CLAIM = exports.ACCESS_COLLECTION = void 0;
exports.parseAccessDoc = parseAccessDoc;
exports.effectiveAccess = effectiveAccess;
exports.claimsFromAccessDoc = claimsFromAccessDoc;
exports.claimsDiffer = claimsDiffer;
exports.accessReduced = accessReduced;
exports.planSync = planSync;
exports.accessDocFromClaims = accessDocFromClaims;
exports.validateAccessEdit = validateAccessEdit;
exports.authorizeAccessEdit = authorizeAccessEdit;
exports.applyAccessEdit = applyAccessEdit;
// GENERATED from iris-auth/src/access/accessDoc.ts by rbac/scripts/vendor.sh. Do not edit here.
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
const claims_1 = require("./claims");
exports.ACCESS_COLLECTION = 'access';
/** Claim holding the record's revision, so clients can tell their token is behind. */
exports.ACCESS_REV_CLAIM = 'arev';
exports.OWNER_CLAIM = 'owner';
/**
 * Break-glass owners: always owner + super admin, whatever Firestore says, so a Firestore outage, a wiped
 * collection or a bad edit can never lock them out. Kept in code on purpose (not in Firestore).
 */
exports.BREAK_GLASS_OWNER_EMAILS = ['jona@jonaohana.com'];
const isBreakGlassEmail = (email) => !!email && exports.BREAK_GLASS_OWNER_EMAILS.includes(email.trim().toLowerCase());
exports.isBreakGlassEmail = isBreakGlassEmail;
exports.EMPTY_ACCESS = {
    email: null, owner: false, superadmin: false, apps: {}, rev: 0, updatedAt: null, updatedBy: null, note: null,
};
/** Normalise a raw Firestore record, dropping anything malformed. `null` for a missing record. */
function parseAccessDoc(raw) {
    if (!raw || typeof raw !== 'object')
        return null;
    const apps = {};
    if (raw.apps && typeof raw.apps === 'object') {
        for (const [k, v] of Object.entries(raw.apps))
            if (claims_1.NAME_RE.test(k) && (0, claims_1.isAppRole)(v))
                apps[k] = v;
    }
    const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
    const str = (v) => (typeof v === 'string' && v ? v : null);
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
function effectiveAccess(doc, email) {
    const glass = (0, exports.isBreakGlassEmail)(email ?? doc?.email);
    const owner = glass || !!doc?.owner;
    return { owner, superadmin: owner || !!doc?.superadmin, apps: { ...(doc?.apps ?? {}) } };
}
const MANAGED_ROLES = [claims_1.SUPER_ADMIN_ROLE, 'admin'];
/**
 * The custom claims a user should have, given their record and their current claims. Everything the record doesn't
 * manage is kept. A missing record means "no admin access" (except break-glass owners).
 */
function claimsFromAccessDoc(doc, existing, email, rev = doc?.rev ?? 0) {
    const next = { ...(existing || {}) };
    const eff = effectiveAccess(doc, email);
    if (eff.superadmin)
        next.role = claims_1.SUPER_ADMIN_ROLE;
    else if (typeof next.role === 'string' && MANAGED_ROLES.includes(next.role))
        next.role = 'user';
    if (eff.owner)
        next[exports.OWNER_CLAIM] = true;
    else
        delete next[exports.OWNER_CLAIM];
    if (Object.keys(eff.apps).length)
        next.apps = eff.apps;
    else
        delete next.apps;
    if (doc)
        next[exports.ACCESS_REV_CLAIM] = rev;
    else
        delete next[exports.ACCESS_REV_CLAIM];
    return next;
}
/** Stable JSON (sorted keys) so two claim objects can be compared. */
function stable(v) {
    if (Array.isArray(v))
        return '[' + v.map(stable).join(',') + ']';
    if (v && typeof v === 'object') {
        return '{' + Object.keys(v).sort().map((k) => JSON.stringify(k) + ':' + stable(v[k])).join(',') + '}';
    }
    return JSON.stringify(v);
}
/** True when the claims differ in anything but `arev`. */
function claimsDiffer(a, b) {
    const strip = (c) => { const { [exports.ACCESS_REV_CLAIM]: _r, ...rest } = c || {}; return rest; };
    return stable(strip(a)) !== stable(strip(b));
}
/** True when `after` grants less admin access than `before` (sessions should then be revoked). */
function accessReduced(before, after) {
    const b = before || {};
    const a = after || {};
    const rank = (r) => (r === claims_1.SUPER_ADMIN_ROLE ? 2 : r === 'admin' ? 1 : 0);
    if (rank(a.role) < rank(b.role))
        return true;
    if (b[exports.OWNER_CLAIM] === true && a[exports.OWNER_CLAIM] !== true)
        return true;
    for (const [app, r] of Object.entries((b.apps || {}))) {
        if (!(0, claims_1.isAppRole)(r))
            continue;
        const now = (a.apps || {})[app];
        if (!(0, claims_1.isAppRole)(now) || (0, claims_1.appRank)(now) < (0, claims_1.appRank)(r))
            return true;
    }
    return false;
}
/** What the sync function does for one record write. Throws when the claims would be too large for Firebase. */
function planSync(doc, existing, email) {
    const current = doc?.rev ?? 0;
    const desired = claimsFromAccessDoc(doc, existing, email, current);
    if (!claimsDiffer(desired, existing) && (!doc || (existing || {})[exports.ACCESS_REV_CLAIM] === current)) {
        return { claims: null, rev: current, revoke: false };
    }
    const rev = doc ? current + 1 : current;
    const claims = claimsFromAccessDoc(doc, existing, email, rev);
    const size = (0, claims_1.claimsBytes)(claims);
    if (size > claims_1.CLAIMS_MAX_BYTES)
        throw new Error('Claims would use ' + size + ' of ' + claims_1.CLAIMS_MAX_BYTES + ' bytes.');
    return { claims, rev, revoke: accessReduced(existing, claims) };
}
/** A record built from a user's current claims: used to import admins set up before Firestore was the source. */
function accessDocFromClaims(claims, email) {
    const c = claims || {};
    const apps = {};
    for (const [k, v] of Object.entries((c.apps || {})))
        if (claims_1.NAME_RE.test(k) && (0, claims_1.isAppRole)(v))
            apps[k] = v;
    return {
        ...exports.EMPTY_ACCESS,
        email: email?.toLowerCase() ?? null,
        owner: c[exports.OWNER_CLAIM] === true,
        superadmin: c.role === claims_1.SUPER_ADMIN_ROLE || c.role === 'admin' || c[exports.OWNER_CLAIM] === true,
        apps,
    };
}
/** Shape check for an edit sent by a client. */
function validateAccessEdit(edit) {
    if (!edit || typeof edit !== 'object')
        return 'Missing change.';
    if (edit.owner !== undefined && typeof edit.owner !== 'boolean')
        return 'owner must be true or false.';
    if (edit.superadmin !== undefined && typeof edit.superadmin !== 'boolean')
        return 'superadmin must be true or false.';
    for (const [app, r] of Object.entries(edit.apps ?? {})) {
        if (!claims_1.NAME_RE.test(app))
            return 'Invalid app name: ' + app;
        if (r !== null && !(0, claims_1.isAppRole)(r))
            return 'Invalid role for ' + app + '.';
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
function authorizeAccessEdit(editor, targetUid, target, edit) {
    const bad = validateAccessEdit(edit);
    if (bad)
        return bad;
    const self = editor.uid === targetUid;
    if (editor.owner) {
        if (self && (edit.owner === false || edit.superadmin === false))
            return 'You cannot remove your own owner or super admin access.';
        return null;
    }
    if (!editor.superadmin)
        return 'Only owners and super admins can manage admins.';
    if (edit.owner !== undefined || edit.superadmin !== undefined)
        return 'Only an owner can grant or remove super admin and owner.';
    if (target && (target.owner || target.superadmin) && !self)
        return 'Only an owner can change another super admin.';
    return null;
}
/** Apply an edit to a record (null = new record). Clears `superadmin` when `owner` goes on and keeps them consistent. */
function applyAccessEdit(target, edit) {
    const next = { ...(target ?? exports.EMPTY_ACCESS), apps: { ...(target?.apps ?? {}) } };
    if (edit.owner !== undefined)
        next.owner = edit.owner;
    if (edit.superadmin !== undefined)
        next.superadmin = edit.superadmin;
    if (next.owner)
        next.superadmin = true;
    for (const [app, r] of Object.entries(edit.apps ?? {})) {
        if (r === null)
            delete next.apps[app];
        else
            next.apps[app] = r;
    }
    return next;
}
/** True when a record grants nothing (it can be deleted). */
const grantsNothing = (d) => !d || (!d.owner && !d.superadmin && !Object.keys(d.apps).length);
exports.grantsNothing = grantsNothing;
