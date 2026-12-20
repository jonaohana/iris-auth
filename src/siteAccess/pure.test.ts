import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isApiRequest, isSiteAccessEndpoint, isSiteLockedBody, isTokenFresh, readUnlockResponse, tokenExpiry, unlockErrorMessage, withTokenParam,
} from './pure';

const decode = (b64: string) => Buffer.from(b64, 'base64').toString('utf8');
const tokenWith = (exp: number) => `${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.sig`;

test('only calls to the API origin carry the token', () => {
  assert.equal(isApiRequest('https://api.app.test/api/videos', 'https://api.app.test/api'), true);
  assert.equal(isApiRequest('https://API.app.test/x', 'https://api.app.test'), true);
  assert.equal(isApiRequest('https://cdn.app.test/a.mp4', 'https://api.app.test/api'), false);
  assert.equal(isApiRequest('https://api.app.test.evil.com/x', 'https://api.app.test'), false);
});

test('the gate endpoints are recognised, look-alikes are not', () => {
  assert.equal(isSiteAccessEndpoint('https://a.test/api/site-access'), true);
  assert.equal(isSiteAccessEndpoint('https://a.test/api/site-access/status'), true);
  assert.equal(isSiteAccessEndpoint('https://a.test/api/site-accessories'), false);
  assert.equal(isSiteAccessEndpoint('https://a.test/gate/status', '/gate'), true);
});

test('token expiry is read from the payload; junk is not fresh', () => {
  assert.equal(tokenExpiry(tokenWith(5000), decode), 5000);
  assert.equal(isTokenFresh(tokenWith(5000), 4999, decode), true);
  assert.equal(isTokenFresh(tokenWith(5000), 5000, decode), false);
  for (const bad of [null, '', 'abc', 'a.b.c', '!!!.sig']) assert.equal(isTokenFresh(bad, 0, decode), false, String(bad));
});

test('answers map to what the splash shows', () => {
  assert.deepEqual(readUnlockResponse(200, { token: 't', expiresAt: 9 }), { ok: true, token: 't', expiresAt: 9 });
  assert.deepEqual(readUnlockResponse(200, { required: false }), { ok: true, token: null });
  assert.deepEqual(readUnlockResponse(401, {}), { ok: false, reason: 'wrong' });
  assert.deepEqual(readUnlockResponse(429, { retryAfter: 120 }), { ok: false, reason: 'rate', retryAfter: 120 });
  assert.deepEqual(readUnlockResponse(500, null), { ok: false, reason: 'network' });
  assert.equal(unlockErrorMessage({ ok: false, reason: 'rate', retryAfter: 61 }), 'Too many attempts. Try again in 2 minutes.');
  assert.equal(unlockErrorMessage({ ok: false, reason: 'network' }, 'Pixitube'), "We couldn't reach Pixitube. Check your connection and try again.");
  assert.equal(isSiteLockedBody(401, { error: 'site_locked' }), true);
  assert.equal(isSiteLockedBody(401, { error: 'unauthorized' }), false);
});

test('?sa= is added or replaced, keeping the rest of the URL', () => {
  assert.equal(withTokenParam('wss://a.test/ws', 't 1'), 'wss://a.test/ws?sa=t%201');
  assert.equal(withTokenParam('https://a.test/m.mp4?x=1&sa=old#t', 'new'), 'https://a.test/m.mp4?x=1&sa=new#t');
  assert.equal(withTokenParam('https://a.test/m.mp4?sa=old', null), 'https://a.test/m.mp4');
});
