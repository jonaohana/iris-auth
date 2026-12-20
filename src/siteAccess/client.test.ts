import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSiteAccessClient } from './client';

function memoryStorage() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v); }, removeItem: (k: string) => { m.delete(k); }, m };
}
const fresh = () => `${Buffer.from(JSON.stringify({ exp: Date.now() + 60_000 })).toString('base64url')}.sig`;

test('unlock stores the token; API calls carry it, other hosts never see it; site_locked clears it', async () => {
  const seen: { url: string; token: string | null }[] = [];
  const token = fresh();
  (globalThis as any).fetch = async (input: any, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input.url;
    seen.push({ url, token: new Headers(init?.headers).get('x-site-access') });
    if (url.endsWith('/api/site-access')) return new Response(JSON.stringify({ token, expiresAt: 1 }), { status: 200 });
    if (url.endsWith('/locked')) return new Response(JSON.stringify({ error: 'site_locked' }), { status: 401 });
    return new Response('{}', { status: 200 });
  };
  const storage = memoryStorage();
  const site = createSiteAccessClient({ apiUrl: 'https://api.app.test/api', appName: 'Demo App', storage });
  site.install();

  assert.deepEqual(await site.unlock('pw'), { ok: true, token, expiresAt: 1 });
  assert.equal(storage.m.get('demo-app:siteAccess'), token);
  assert.equal(site.hasFreshToken(), true);

  await fetch('https://api.app.test/api/videos');
  await fetch('https://cdn.other.test/a.png');
  assert.equal(seen[seen.length - 2].token, token);
  assert.equal(seen[seen.length - 1].token, null);

  let locked = false;
  site.onLocked(() => { locked = true; });
  await fetch('https://api.app.test/locked');
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(locked, true);
  assert.equal(site.token(), null);
  assert.equal(storage.m.size, 0);
});

test('an async storage (AsyncStorage on native) is read before ready resolves', async () => {
  const token = fresh();
  const site = createSiteAccessClient({
    apiUrl: 'https://api.app.test', appName: 'x',
    storage: { getItem: async () => token, setItem: async () => {}, removeItem: async () => {} },
  });
  assert.equal(site.token(), null);
  await site.ready;
  assert.equal(site.token(), token);
  assert.equal(site.withToken('wss://api.app.test/ws'), `wss://api.app.test/ws?sa=${token}`);
});
