import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clientIp, decideAccess, isExemptPath } from './policy.js';

test('the gate and health checks are exempt; everything else is not', () => {
  for (const p of ['/', '/health', '/health/db', '/api/health', '/api/site-access', '/api/site-access/status']) assert.equal(isExemptPath(p), true, p);
  for (const p of ['/media/uploads/a.mp4', '/api/products', '/api/site-accessx', '/healthz']) assert.equal(isExemptPath(p), false, p);
});

test('extra exempt paths: exact, or a prefix ending in / or *', () => {
  const extra = ['/api/store/stripe-webhook', '/hooks/', '/api/pub*'];
  assert.equal(isExemptPath('/api/store/stripe-webhook', undefined, extra), true);
  assert.equal(isExemptPath('/api/store/stripe-webhook/x', undefined, extra), false);
  assert.equal(isExemptPath('/hooks/github', undefined, extra), true);
  assert.equal(isExemptPath('/api/public/x', undefined, extra), true);
  assert.equal(isExemptPath('/api/gate', '/api/gate'), true, 'custom base path');
});

const base = { enabled: true, strict: true, method: 'GET', path: '/api/videos', origin: undefined as string | undefined, tokenValid: false };

test('strict (default): every caller needs the token, curl and scripts included', () => {
  assert.equal(decideAccess(base), 'deny');
  assert.equal(decideAccess({ ...base, origin: 'https://app.test' }), 'deny');
  assert.equal(decideAccess({ ...base, tokenValid: true }), 'allow');
  assert.equal(decideAccess({ ...base, method: 'OPTIONS' }), 'allow', 'CORS preflight');
  assert.equal(decideAccess({ ...base, path: '/api/site-access/status' }), 'allow');
  assert.equal(decideAccess({ ...base, path: '/api/hook', exemptPaths: ['/api/hook'] }), 'allow');
  assert.equal(decideAccess({ ...base, enabled: false }), 'allow', 'no password configured');
});

test('not strict: only browser calls (with an Origin) are gated', () => {
  assert.equal(decideAccess({ ...base, strict: false }), 'allow');
  assert.equal(decideAccess({ ...base, strict: false, origin: 'https://app.test' }), 'deny');
});

test('clientIp counts the trusted proxies from the right and ignores forged entries', () => {
  assert.equal(clientIp('6.6.6.6, 1.2.3.4, 130.176.0.1', '10.0.0.5', 2), '1.2.3.4');
  assert.equal(clientIp('6.6.6.6, 1.2.3.4', '10.0.0.5', 1), '1.2.3.4');
  assert.equal(clientIp('1.2.3.4', '10.0.0.5', 3), '1.2.3.4');
  assert.equal(clientIp('6.6.6.6', '10.0.0.5', 0), '10.0.0.5');
  assert.equal(clientIp(undefined, '127.0.0.1', 1), '127.0.0.1');
  assert.equal(clientIp('', undefined, 1), 'unknown');
});
