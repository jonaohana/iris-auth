import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accountAllowed, firestoreSource, parseRemoteConfig, siteAccessDocId } from './remote.js';
import { hashSitePassword, verifySitePassword } from './password.js';

test('passwords are stored as scrypt hashes and verified', async () => {
  const h = await hashSitePassword('correct horse');
  assert.match(h, /^scrypt\$16384\$8\$1\$/);
  assert.notEqual(h, await hashSitePassword('correct horse'), 'salted');
  assert.equal(await verifySitePassword('correct horse', h), true);
  assert.equal(await verifySitePassword(' correct horse ', h), true, 'trimmed like the env password');
  assert.equal(await verifySitePassword('wrong horse', h), false);
  assert.equal(await verifySitePassword('', h), false);
  assert.equal(await verifySitePassword('x', 'plain-text'), false);
  assert.equal(await verifySitePassword('x', null), false);
  await assert.rejects(hashSitePassword('short'), /8 characters/);
});

test('stored documents are normalised', () => {
  assert.equal(parseRemoteConfig(null), null);
  const c = parseRemoteConfig({ enabled: true, emails: [' Jo@Example.com', 'jo@example.com', 'not-an-email', 3], revokedBefore: { toMillis: () => 42 } })!;
  assert.deepEqual(c.emails, ['jo@example.com']);
  assert.equal(c.revokedBefore, 42);
  assert.equal(c.passwordHash, null);
  assert.equal(parseRemoteConfig({ enabled: 'yes' })!.enabled, false, 'only a real true locks');
  assert.equal(siteAccessDocId('pixitube', 'dev'), 'pixitube__dev');
  assert.equal(siteAccessDocId('pixitube', 'development'), 'pixitube__dev');
  assert.equal(siteAccessDocId('pixitube', 'PRODUCTION'), 'pixitube__prod');
  assert.equal(siteAccessDocId('pixitube', ''), 'pixitube__local');
});

test('firestoreSource reads siteAccess/<app>__<stage>', async () => {
  const paths: string[] = [];
  const db = { doc: (p: string) => { paths.push(p); return { get: async () => ({ exists: p.endsWith('__dev'), data: () => ({ enabled: true }) }) }; } };
  assert.equal((await firestoreSource(db, 'pixitube', 'dev').load())!.enabled, true);
  assert.equal(await firestoreSource(db, 'pixitube', 'prod').load(), null);
  assert.deepEqual(paths, ['siteAccess/pixitube__dev', 'siteAccess/pixitube__prod']);
});

test('accounts get in by verified listed email, super admin, or a role on this app', () => {
  const emails = ['tester@example.com'];
  assert.equal(accountAllowed({ uid: 'a', email: 'Tester@example.com', emailVerified: true }, emails, 'pixitube'), true);
  assert.equal(accountAllowed({ uid: 'a', email: 'tester@example.com', emailVerified: false }, emails, 'pixitube'), false, 'unverified email');
  assert.equal(accountAllowed({ uid: 'a', email: 'x@example.com', emailVerified: true }, emails, 'pixitube'), false);
  assert.equal(accountAllowed({ uid: 'a', claims: { role: 'superadmin' } }, [], 'pixitube'), true);
  assert.equal(accountAllowed({ uid: 'a', claims: { apps: { pixitube: 'staff' } } }, [], 'pixitube'), true);
  assert.equal(accountAllowed({ uid: 'a', claims: { apps: { ganjahub: 'admin' } } }, [], 'pixitube'), false, 'another app');
  assert.equal(accountAllowed({ uid: 'a', claims: { role: 'admin' } }, [], 'pixitube'), false, 'a bare admin role is not enough');
});

test('owner emails: default, override, verified only', async () => {
  const { parseOwnerEmails, isOwner, DEFAULT_OWNER_EMAILS } = await import('./remote.js');
  assert.deepEqual(parseOwnerEmails(undefined), [...DEFAULT_OWNER_EMAILS]);
  assert.deepEqual(parseOwnerEmails(' A@x.io , junk, a@x.io'), ['a@x.io']);
  assert.equal(isOwner({ uid: '1', email: 'JONA@jonaohana.com', emailVerified: true }, DEFAULT_OWNER_EMAILS), true);
  assert.equal(isOwner({ uid: '1', email: 'jona@jonaohana.com', emailVerified: false }, DEFAULT_OWNER_EMAILS), false);
});
