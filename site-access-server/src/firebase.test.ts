import { test } from 'node:test';
import assert from 'node:assert/strict';
import { firebaseSiteAccess, type FirebaseAppLike } from './firebase.js';

const fakeApp = (calls: string[]): FirebaseAppLike => ({
  firestore: () => ({ doc: (p: string) => ({ get: async () => { calls.push(`doc ${p}`); return { exists: true, data: () => ({ enabled: true }) }; } }) }),
  auth: () => ({
    verifyIdToken: async (t: string, revoked?: boolean) => { calls.push(`verify ${t} ${!!revoked}`); return { uid: 'u1', email: 'a@b.co', email_verified: true, apps: { old: 'staff' } }; },
    getUser: async () => { calls.push('getUser'); return { customClaims: { apps: { pixitube: 'admin' } } }; },
  }),
});

test('with a service account: Firestore settings and fresh claims', async () => {
  const calls: string[] = [];
  const fb = firebaseSiteAccess(async () => fakeApp(calls), { app: 'pixitube', stage: 'dev', hasServiceAccount: true });
  assert.equal((await fb.source!.load())!.enabled, true);
  const acc = await fb.verifyAccount('tok');
  assert.deepEqual(acc.claims, { apps: { pixitube: 'admin' } });
  assert.deepEqual(calls, ['doc siteAccess/pixitube__dev', 'verify tok true', 'getUser']);
});

test('without one: no Firestore side, the token claims are used', async () => {
  const calls: string[] = [];
  const fb = firebaseSiteAccess(async () => fakeApp(calls), { app: 'pixitube', stage: 'dev', hasServiceAccount: false });
  assert.equal(fb.source, undefined);
  const acc = await fb.verifyAccount('tok');
  assert.deepEqual((acc.claims as { apps: unknown }).apps, { old: 'staff' });
  assert.deepEqual(calls, ['verify tok false']);
});
