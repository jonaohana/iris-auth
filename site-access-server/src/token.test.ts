import { createHmac } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { accessIdentity, accessKeyHex, credentialsMatch, issueToken, secretMatches, verifyToken } from './token.js';

const secret = 'test-secret-that-is-long-enough-123456';
const now = 1_700_000_000_000;
const day = 86_400_000;
const key = (pw = 'pw', s = secret) => accessKeyHex(s, pw);

test('secretMatches compares exactly and rejects empty or non-string input', () => {
  assert.equal(secretMatches('open sesame', 'open sesame'), true);
  assert.equal(secretMatches('open sesam', 'open sesame'), false);
  assert.equal(secretMatches('', 'open sesame'), false);
  assert.equal(secretMatches(undefined, 'open sesame'), false);
  assert.equal(secretMatches({ password: 'x' }, 'x'), false);
  assert.equal(secretMatches('x', ''), false);
});

test('credentialsMatch needs the username only when the site has one', () => {
  assert.equal(credentialsMatch({ password: 'pw' }, { username: '', password: 'pw' }), true);
  assert.equal(credentialsMatch({ username: 'team', password: 'pw' }, { username: 'team', password: 'pw' }), true);
  assert.equal(credentialsMatch({ username: ' team ', password: 'pw' }, { username: 'team', password: 'pw' }), true);
  assert.equal(credentialsMatch({ password: 'pw' }, { username: 'team', password: 'pw' }), false);
  assert.equal(credentialsMatch({ username: 'team', password: 'nope' }, { username: 'team', password: 'pw' }), false);
});

test('an issued token verifies until it expires', () => {
  const { token, expiresAt } = issueToken(key(), now, day);
  assert.equal(expiresAt, now + day);
  assert.equal(verifyToken(token, key(), now + day - 1), true);
  assert.equal(verifyToken(token, key(), now + day), false);
});

test('changing the password, the username or the secret invalidates existing tokens', () => {
  const { token } = issueToken(key(), now, day);
  assert.equal(verifyToken(token, key('pw2'), now), false);
  assert.equal(verifyToken(token, key('pw', secret + 'x'), now), false);
  assert.equal(verifyToken(token, key(accessIdentity('team', 'pw')), now), false);
});

test('tampered or malformed tokens are rejected', () => {
  const { token } = issueToken(key(), now, day);
  const [, sig] = token.split('.');
  const forged = Buffer.from(JSON.stringify({ exp: now + 365 * day })).toString('base64url');
  assert.equal(verifyToken(`${forged}.${sig}`, key(), now), false);
  for (const bad of [undefined, '', 'abc', 'a.b', `${token}.x`, 'x'.repeat(600), 42]) {
    assert.equal(verifyToken(bad, key(), now), false, String(bad));
  }
});

test('tokens are signed with the hex key as a UTF-8 string (what a CDN edge function checks)', () => {
  const keyHex = key();
  assert.match(keyHex, /^[0-9a-f]{64}$/);
  assert.equal(keyHex, createHmac('sha256', secret).update('site-access:pw').digest('hex'));
  const { token } = issueToken(keyHex, now, day);
  const [payload, sig] = token.split('.');
  assert.equal(sig, createHmac('sha256', keyHex).update(payload).digest('base64url'));
  assert.deepEqual(JSON.parse(Buffer.from(payload, 'base64url').toString()), { exp: now + day, iat: now });
  assert.equal(accessIdentity('', 'pw'), 'pw', 'no username: same key as before, existing tokens stay valid');
});

test('revokedBefore refuses tokens issued earlier, and old tokens without iat', () => {
  const { token } = issueToken(key(), now, day);
  assert.equal(verifyToken(token, key(), now + 1, now), true);
  assert.equal(verifyToken(token, key(), now + 1, now + 1), false);
  const legacy = `${Buffer.from(JSON.stringify({ exp: now + day })).toString('base64url')}`;
  const sig = createHmac('sha256', key()).update(legacy).digest('base64url');
  assert.equal(verifyToken(`${legacy}.${sig}`, key(), now), true, 'no revocation: legacy tokens still fine');
  assert.equal(verifyToken(`${legacy}.${sig}`, key(), now, 1), false);
});
