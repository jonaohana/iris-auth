import { test } from 'node:test';
import assert from 'node:assert/strict';
import { counterRetryAfter, createMemoryAttemptStore } from './attempts.js';

test('the memory store blocks a client after too many failures and frees it after the window', () => {
  let t = 1_700_000_000_000;
  const s = createMemoryAttemptStore({ perClient: 3, global: 100, windowMs: 60_000 }, () => t);
  for (let i = 0; i < 3; i++) { assert.equal(s.retryAfter('a'), 0); s.recordFailure('a'); }
  t += 1000;
  assert.equal(s.retryAfter('a'), 59);
  assert.equal(s.retryAfter('b'), 0, 'other clients are unaffected');
  t += 59_000;
  assert.equal(s.retryAfter('a'), 0);
});

test('a success clears the client; the global ceiling still applies', () => {
  const t = 1_700_000_000_000;
  const s = createMemoryAttemptStore({ perClient: 3, global: 4, windowMs: 60_000 }, () => t);
  s.recordFailure('a'); s.recordFailure('a'); s.recordSuccess('a'); s.recordFailure('a');
  assert.equal(s.retryAfter('a'), 0);
  s.recordFailure('b');
  assert.equal(s.retryAfter('c'), 60, 'four failures in total hit the global ceiling');
});

test('shared counters block until their window runs out', () => {
  const cfg = { perClient: 10, global: 300 };
  assert.equal(counterRetryAfter({ mine: 9, mineTtlMs: 5000, global: 50, globalTtlMs: 9000 }, cfg), 0);
  assert.equal(counterRetryAfter({ mine: 10, mineTtlMs: 5001, global: 50, globalTtlMs: 9000 }, cfg), 6);
  assert.equal(counterRetryAfter({ mine: 0, mineTtlMs: -2, global: 300, globalTtlMs: 120_000 }, cfg), 120);
  assert.equal(counterRetryAfter({ mine: 10, mineTtlMs: 0, global: 0, globalTtlMs: 0 }, cfg), 1);
});
