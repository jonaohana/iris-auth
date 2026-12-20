import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAccessDoc, claimsFromAccessDoc, planSync, accessReduced, accessDocFromClaims,
  authorizeAccessEdit, applyAccessEdit, grantsNothing, hasAppRole, parseClaims,
} from './index';

const GLASS = 'jona@jonaohana.com';
const sam = parseAccessDoc({ email: 'Sam@x.com', apps: { pixitube: 'admin', hermes: 'viewer', 'Bad App': 'admin', x: 'god' }, rev: 3 })!;

test('parseAccessDoc normalises and drops junk', () => {
  assert.equal(sam.email, 'sam@x.com');
  assert.deepEqual(sam.apps, { pixitube: 'admin', hermes: 'viewer' });
  assert.equal(parseAccessDoc(null), null);
  assert.equal(parseAccessDoc({ owner: true })!.superadmin, true);
});

test('claims from a record keep unrelated claims and replace managed ones', () => {
  const c = claimsFromAccessDoc(sam, { role: 'admin', tenants: { 'ganjahub/s1': 'owner' }, foo: 1, apps: { old: 'admin' } }, sam.email);
  assert.deepEqual(c, { role: 'user', tenants: { 'ganjahub/s1': 'owner' }, foo: 1, apps: { pixitube: 'admin', hermes: 'viewer' }, arev: 3 });
  assert.ok(hasAppRole(parseClaims(c), 'hermes', 'viewer'));
  assert.ok(!hasAppRole(parseClaims(c), 'hermes', 'staff'));
});

test('break-glass owner keeps everything even with no record', () => {
  const c = claimsFromAccessDoc(null, {}, GLASS);
  assert.equal(c.role, 'superadmin');
  assert.equal(c.owner, true);
});

test('planSync bumps rev once and then settles (no trigger loop)', () => {
  const first = planSync(sam, {}, sam.email);
  assert.equal(first.rev, 4);
  assert.equal(first.claims!.arev, 4);
  assert.equal(first.revoke, false);
  const settled = planSync({ ...sam, rev: 4 }, first.claims, sam.email);
  assert.equal(settled.claims, null);
});

test('removing access asks for revocation', () => {
  const before = { role: 'user', apps: { pixitube: 'admin' }, arev: 4 };
  const plan = planSync({ ...sam, apps: { pixitube: 'viewer' }, rev: 4 }, before, sam.email);
  assert.equal(plan.revoke, true);
  assert.equal(planSync(null, before, sam.email).revoke, true);
  assert.equal(accessReduced({ role: 'superadmin' }, { role: 'user' }), true);
  assert.equal(accessReduced({ apps: { a: 'viewer' } }, { apps: { a: 'admin' } }), false);
});

test('import from claims', () => {
  const d = accessDocFromClaims({ role: 'admin', apps: { pixitube: 'staff' } }, 'A@b.com');
  assert.equal(d.superadmin, true);
  assert.deepEqual(d.apps, { pixitube: 'staff' });
  assert.equal(d.email, 'a@b.com');
});

test('who may edit whom', () => {
  const owner = { uid: 'o', owner: true, superadmin: true };
  const sup = { uid: 's', owner: false, superadmin: true };
  const nobody = { uid: 'n', owner: false, superadmin: false };
  assert.equal(authorizeAccessEdit(owner, 'x', null, { superadmin: true }), null);
  assert.match(authorizeAccessEdit(owner, 'o', null, { owner: false })!, /own/);
  assert.equal(authorizeAccessEdit(sup, 'x', sam, { apps: { pixitube: null } }), null);
  assert.match(authorizeAccessEdit(sup, 'x', sam, { superadmin: true })!, /owner/);
  assert.match(authorizeAccessEdit(sup, 'y', { ...sam, superadmin: true }, { apps: { a: 'admin' } })!, /owner/);
  assert.ok(authorizeAccessEdit(nobody, 'x', null, { apps: { a: 'admin' } }));
  assert.ok(authorizeAccessEdit(owner, 'x', null, { apps: { a: 'boss' as any } }));
});

test('applyAccessEdit and grantsNothing', () => {
  const d = applyAccessEdit(sam, { apps: { pixitube: null, hermes: null } });
  assert.ok(grantsNothing(d));
  assert.equal(applyAccessEdit(null, { owner: true }).superadmin, true);
});
