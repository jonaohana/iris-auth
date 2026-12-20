import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hashSitePassword } from './password.js';
import {
  base32Decode, base32Encode, createBreakGlass, parseBreakGlassAccounts, totpAt, totpMatch, verifyBreakGlassToken, issueBreakGlassToken,
} from './breakGlass.js';

const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ'; // RFC 6238 test key "12345678901234567890"

test('TOTP matches the RFC 6238 vectors', () => {
  assert.equal(totpAt(SECRET, Math.floor(59 / 30)), '287082');
  assert.equal(totpAt(SECRET, Math.floor(1111111109 / 30)), '081804');
  assert.equal(totpAt(SECRET, Math.floor(1234567890 / 30)), '005924');
});

test('base32 round trip', () => {
  const b = Buffer.from('hello break glass');
  assert.deepEqual(base32Decode(base32Encode(b)), b);
  assert.equal(base32Decode('not base32!'), null);
});

test('totpMatch accepts ±1 step and rejects others', () => {
  const t = 1_700_000_000_000;
  const step = Math.floor(t / 30_000);
  assert.equal(totpMatch(SECRET, totpAt(SECRET, step), t), step);
  assert.equal(totpMatch(SECRET, totpAt(SECRET, step - 1), t), step - 1);
  assert.equal(totpMatch(SECRET, totpAt(SECRET, step + 3), t), null);
  assert.equal(totpMatch(SECRET, '12345', t), null);
});

test('parse skips malformed entries', () => {
  const bad: string[] = [];
  const list = parseBreakGlassAccounts(`A@x.com|scrypt$1$1$1$a$b|${SECRET}; nope|x|y; b@x.com|plain|${SECRET}`, (e) => bad.push(e));
  assert.equal(list.length, 1);
  assert.equal(list[0].email, 'a@x.com');
  assert.equal(bad.length, 2);
});

test('tokens are bound to app, stage, expiry and revocation', () => {
  const s = { email: 'a@x.com', iat: 1000, exp: 5000, app: 'pixitube', stage: 'dev', jti: 'j' };
  const tok = issueBreakGlassToken('k', s);
  assert.equal(verifyBreakGlassToken(tok, 'k', 'pixitube', 'dev', 2000)?.email, 'a@x.com');
  assert.equal(verifyBreakGlassToken(tok, 'k', 'pixitube', 'prod', 2000), null);
  assert.equal(verifyBreakGlassToken(tok, 'k', 'hermes', 'dev', 2000), null);
  assert.equal(verifyBreakGlassToken(tok, 'other', 'pixitube', 'dev', 2000), null);
  assert.equal(verifyBreakGlassToken(tok, 'k', 'pixitube', 'dev', 6000), null);
  assert.equal(verifyBreakGlassToken(tok, 'k', 'pixitube', 'dev', 2000, 1500), null);
  assert.equal(verifyBreakGlassToken(tok.slice(0, -2) + 'xx', 'k', 'pixitube', 'dev', 2000), null);
});

function fakeRes() {
  const r: any = { code: 0, body: null, headers: {} as Record<string, string> };
  r.setHeader = (k: string, v: string) => { r.headers[k] = v; };
  r.status = (c: number) => { r.code = c; return r; };
  r.json = (b: unknown) => { r.body = b; return r; };
  return r;
}
const req = (body: unknown, ip = '1.2.3.4') => ({ method: 'POST', body, header: (n: string) => (n === 'x-forwarded-for' ? ip : undefined) });

test('login: needs email + password + code, codes work once, then locks out', async () => {
  let t = 1_700_000_000_000;
  const hash = await hashSitePassword('correct horse battery');
  const events: string[] = [];
  const bg = createBreakGlass({ app: 'pixitube', stage: 'dev', accounts: `jona@x.com|${hash}|${SECRET}`, secret: 's3cret', now: () => t, onEvent: (e) => events.push(`${e.type}:${e.reason ?? ''}`) });
  assert.equal(bg.enabled, true);
  const login = bg.login(async () => ({ extra: 1 }));
  const code = () => totpAt(SECRET, Math.floor(t / 30_000));

  let res = fakeRes();
  await login(req({ email: 'jona@x.com', password: 'wrong password', code: code() }) as any, res);
  assert.equal(res.code, 401);

  res = fakeRes();
  await login(req({ email: 'JONA@x.com', password: 'correct horse battery', code: code() }) as any, res);
  assert.equal(res.code, 200);
  assert.equal(res.body.extra, 1);
  assert.equal(bg.verify(res.body.token)?.email, 'jona@x.com');

  res = fakeRes(); // the same code again
  await login(req({ email: 'jona@x.com', password: 'correct horse battery', code: code() }) as any, res);
  assert.equal(res.code, 401);
  assert.ok(events.includes('failure:code reused'));

  for (let i = 0; i < 5; i++) await login(req({ email: 'jona@x.com', password: 'nope nope', code: '000000' }, '9.9.9.9') as any, fakeRes());
  t += 60_000;
  res = fakeRes(); // right everything, but this email is locked for 15 minutes
  await login(req({ email: 'jona@x.com', password: 'correct horse battery', code: code() }, '5.5.5.5') as any, res);
  assert.equal(res.code, 429);
  assert.ok(Number(res.headers['Retry-After']) > 0);

  t += 30 * 60_000; // past the token's 30 minutes
  assert.equal(bg.verify(issueBreakGlassToken('s3cret', { email: 'jona@x.com', iat: t - 31 * 60_000, exp: t - 60_000, app: 'pixitube', stage: 'dev', jti: 'x' })), null);
});

test('off without accounts or secret', async () => {
  const off = createBreakGlass({ app: 'a', stage: 'dev', accounts: '', secret: 'x' });
  assert.equal(off.enabled, false);
  const res = fakeRes();
  await off.login()(req({}) as any, res);
  assert.equal(res.code, 404);
  assert.equal(createBreakGlass({ app: 'a', stage: 'dev', accounts: `a@x.com|scrypt$1$1$1$a$b|${SECRET}`, secret: '' }).enabled, false);
});
