import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSiteAccess, type SiteRequest } from './createSiteAccess.js';

function call(handler: (req: SiteRequest, res: any, next: () => void) => unknown, req: Partial<SiteRequest> & { headers?: Record<string, string> }) {
  const out: { status: number; body: unknown; headers: Record<string, string>; next: boolean } = { status: 200, body: undefined, headers: {}, next: false };
  const res = {
    setHeader: (n: string, v: string) => { out.headers[n.toLowerCase()] = v; },
    status(code: number) { out.status = code; return res; },
    json(b: unknown) { out.body = b; },
  };
  const full: SiteRequest = {
    method: 'GET', originalUrl: '/', socket: { remoteAddress: '1.1.1.1' }, ...req,
    header: (n: string) => req.headers?.[n.toLowerCase()],
  };
  return Promise.resolve(handler(full, res, () => { out.next = true; })).then(() => out);
}

const opts = { appName: 'demo', password: 'pw', secret: 'a-long-signing-secret', production: true };

test('no password: everything passes and status says not required', async () => {
  const site = createSiteAccess({ ...opts, password: '' });
  assert.equal((await call(site.middleware, { originalUrl: '/api/x' })).next, true);
  assert.deepEqual((await call(site.status, {})).body, { required: false, password: false, username: false, signIn: false, granted: true });
});

test('production refuses a password without a signing secret, or the password as the secret', () => {
  assert.throws(() => createSiteAccess({ ...opts, secret: '' }), /signing secret is missing/);
  assert.throws(() => createSiteAccess({ ...opts, password: '', secret: '', source: { load: async () => null } }), /signing secret is missing/);
  assert.throws(() => createSiteAccess({ ...opts, secret: 'pw' }), /must not be the site password/);
  assert.doesNotThrow(() => createSiteAccess({ ...opts, secret: '', production: false }));
});

test('unlock trades the password for a token the middleware accepts', async () => {
  const site = createSiteAccess(opts);
  const locked = await call(site.middleware, { originalUrl: '/api/videos' });
  assert.equal(locked.status, 401);
  assert.deepEqual(locked.body, { error: 'site_locked', siteLocked: true });
  assert.equal(locked.headers['x-robots-tag'], 'noindex, nofollow');

  assert.equal((await call(site.unlock, { method: 'POST', body: { password: 'nope' } })).status, 401);
  const ok = await call(site.unlock, { method: 'POST', body: { password: 'pw' } });
  const { token } = ok.body as { token: string };
  assert.ok(token);
  assert.equal((await call(site.middleware, { originalUrl: '/api/videos', headers: { 'x-site-access': token } })).next, true);
  assert.deepEqual((await call(site.status, { headers: { 'x-site-access': token } })).body, { required: true, password: true, username: false, signIn: false, granted: true });
});

test('a mounted route is checked by its full path, and ?sa= only works on the allowed prefixes', async () => {
  const site = createSiteAccess({ ...opts, queryTokenPaths: ['/media/'] });
  assert.equal((await call(site.middleware, { originalUrl: '/forum/health' })).status, 401);
  const { token } = (await call(site.unlock, { method: 'POST', body: { password: 'pw' } })).body as { token: string };
  assert.equal((await call(site.middleware, { originalUrl: `/media/a.mp4?sa=${token}`, query: { sa: token } })).next, true);
  assert.equal((await call(site.middleware, { originalUrl: `/api/videos?sa=${token}`, query: { sa: token } })).status, 401);
  assert.equal(site.socketAllowed(`/ws?sa=${token}`), true);
  assert.equal(site.socketAllowed('/ws'), false);
});

test('a username site needs both, and too many wrong tries get a 429', async () => {
  const site = createSiteAccess({ ...opts, username: 'team', limits: { perClient: 2, global: 100, windowMs: 60_000 } });
  assert.equal(((await call(site.status, {})).body as { username: boolean }).username, true);
  assert.equal((await call(site.unlock, { method: 'POST', body: { password: 'pw' } })).status, 401);
  assert.equal((await call(site.unlock, { method: 'POST', body: { username: 'x', password: 'pw' } })).status, 401);
  const limited = await call(site.unlock, { method: 'POST', body: { username: 'team', password: 'pw' } });
  assert.equal(limited.status, 429);
  assert.ok(Number(limited.headers['retry-after']) > 0);
});

test('Firestore settings win over SITE_PASSWORD; a change from the panel signs everyone out', async () => {
  const { hashSitePassword } = await import('./password.js');
  let t = 1_700_000_000_000;
  let doc: Record<string, unknown> | null = { enabled: true, passwordHash: await hashSitePassword('panel-password'), emails: [], revokedBefore: 0 };
  const site = createSiteAccess({ ...opts, password: 'env-password', now: () => t, source: { load: async () => (doc ? (await import('./remote.js')).parseRemoteConfig(doc) : null) } });
  await site.ready;
  assert.equal(site.from, 'remote');
  assert.equal((await call(site.unlock, { method: 'POST', body: { password: 'env-password' } })).status, 401);
  const { token } = (await call(site.unlock, { method: 'POST', body: { password: 'panel-password' } })).body as { token: string };
  const keyBefore = site.keyHex;
  assert.equal((await call(site.middleware, { originalUrl: '/api/x', headers: { 'x-site-access': token } })).next, true);

  t += 1000;
  doc = { ...doc, passwordHash: await hashSitePassword('new-password'), revokedBefore: t };
  await site.refresh();
  assert.equal(site.keyHex, keyBefore, 'the key does not change with the password (CDN edge keeps working)');
  assert.equal((await call(site.middleware, { originalUrl: '/api/x', headers: { 'x-site-access': token } })).status, 401, 'signed out');

  doc = { ...doc, enabled: false };
  await site.refresh();
  assert.equal((await call(site.middleware, { originalUrl: '/api/x' })).next, true, 'turned off from the panel');

  doc = null;
  await site.refresh();
  assert.equal(site.from, 'env', 'no document: back to SITE_PASSWORD');
  assert.equal((await call(site.middleware, { originalUrl: '/api/x' })).status, 401);
});

test('outside production, unreadable settings and no SITE_PASSWORD leave the site open (local dev)', async () => {
  const dev = createSiteAccess({ ...opts, production: false, password: '', source: { load: async () => { throw new Error('offline'); } }, log: () => {} });
  assert.equal(dev.enabled, false, 'open even before the first read');
  await dev.ready;
  assert.equal(dev.from, 'env');
  assert.equal((await call(dev.middleware, { originalUrl: '/api/x' })).next, true);
});

test('settings unreadable at boot and no SITE_PASSWORD: stays locked; with one: uses it', async () => {
  const failing = { load: async () => { throw new Error('firestore down'); } };
  const locked = createSiteAccess({ ...opts, password: '', source: failing, log: () => {} });
  await locked.ready;
  assert.equal(locked.from, 'unavailable');
  assert.equal((await call(locked.middleware, { originalUrl: '/api/x' })).status, 401);
  assert.equal((await call(locked.unlock, { method: 'POST', body: { password: 'anything' } })).status, 401);

  const env = createSiteAccess({ ...opts, source: failing, log: () => {} });
  await env.ready;
  assert.equal(env.from, 'env');
  assert.equal((await call(env.unlock, { method: 'POST', body: { password: 'pw' } })).status, 200);
});

test('sign in instead: a listed account gets a token, others a 401', async () => {
  const site = createSiteAccess({
    ...opts,
    source: { load: async () => ({ enabled: true, passwordHash: null, username: '', emails: ['tester@example.com'], revokedBefore: 0 }) },
    verifyAccount: async (idToken) => {
      if (idToken === 'bad') throw new Error('invalid');
      return { uid: idToken, email: `${idToken}@example.com`, emailVerified: true };
    },
  });
  await site.ready;
  const st = (await call(site.status, {})).body as { signIn: boolean; password: boolean };
  assert.equal(st.signIn, true);
  assert.equal(st.password, false, 'accounts only');
  const ok = await call(site.unlockWithAccount, { method: 'POST', body: { idToken: 'tester' } });
  assert.equal(ok.status, 200);
  assert.equal((await call(site.middleware, { originalUrl: '/api/x', headers: { 'x-site-access': (ok.body as { token: string }).token } })).next, true);
  assert.equal((await call(site.unlockWithAccount, { method: 'POST', body: { idToken: 'stranger' } })).status, 401);
  assert.equal((await call(site.unlockWithAccount, { method: 'POST', body: { idToken: 'bad' } })).status, 401);
  assert.equal((await call(site.unlock, { method: 'POST', body: { password: 'pw' } })).status, 401, 'no password set in the panel: only accounts');
});

test('owners always get in by account, even with an env-only lock or Firestore down; unverified owners do not', async () => {
  const verifyAccount = async (idToken: string) => ({ uid: idToken, email: idToken.replace('unverified:', ''), emailVerified: !idToken.startsWith('unverified:') });
  const envOnly = createSiteAccess({ ...opts, verifyAccount, ownerEmails: ['Boss@Example.com'] });
  await envOnly.ready;
  assert.equal((await call(envOnly.unlockWithAccount, { method: 'POST', body: { idToken: 'boss@example.com' } })).status, 200);
  assert.equal((await call(envOnly.unlockWithAccount, { method: 'POST', body: { idToken: 'unverified:boss@example.com' } })).status, 401);
  assert.equal((await call(envOnly.unlockWithAccount, { method: 'POST', body: { idToken: 'other@example.com' } })).status, 401);
  const down = createSiteAccess({ ...opts, password: '', verifyAccount, ownerEmails: ['boss@example.com'], source: { load: async () => { throw new Error('down'); } }, log: () => {} });
  await down.ready;
  assert.equal(down.from, 'unavailable');
  assert.equal(((await call(down.status, {})).body as { signIn: boolean }).signIn, true);
  assert.equal((await call(down.unlockWithAccount, { method: 'POST', body: { idToken: 'boss@example.com' } })).status, 200);
  assert.equal((await call(down.unlockWithAccount, { method: 'POST', body: { idToken: 'other@example.com' } })).status, 401);
});

test('changing SITE_PASSWORD signs everyone out but keeps the signing key; internal passes work while public', async () => {
  const a = createSiteAccess({ ...opts, stage: 'dev' });
  const b = createSiteAccess({ ...opts, stage: 'dev', password: 'pw2' });
  assert.equal(a.keyHex, b.keyHex);
  assert.notEqual(a.keyHex, createSiteAccess({ ...opts, stage: 'prod' }).keyHex, 'one key per stage');
  const { token } = (await call(a.unlock, { method: 'POST', body: { password: 'pw' } })).body as { token: string };
  assert.equal(a.tokenValid(token), true);
  assert.equal(b.tokenValid(token), false);
  const pub = createSiteAccess({ ...opts, password: '' });
  assert.equal(typeof pub.internalPass(), 'string');
  assert.equal(pub.internalPass(), pub.internalPass(), 'cached');
});

test('alwaysLocked: no password and a Firestore "off" still lock; only accounts get in', async () => {
  const site = createSiteAccess({ ...opts, password: '', alwaysLocked: true, source: { load: async () => ({ enabled: false, passwordHash: '', username: '', emails: [], revokedBefore: 0 }) as any } });
  const locked = await call(site.middleware, { originalUrl: '/api/apps' });
  assert.equal(locked.status, 401);
  const status: any = (await call(site.status, {})).body;
  assert.equal(status.required, true);
  assert.equal(status.password, false);
  const wrong = await call(site.unlock, { method: 'POST', originalUrl: '/api/site-access', body: { password: '' } });
  assert.notEqual(wrong.status, 200);
  assert.throws(() => createSiteAccess({ ...opts, password: '', secret: '', alwaysLocked: true }), /signing secret is missing/);
});
