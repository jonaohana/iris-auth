/**
 * Wrong-password limits: per client, plus a global ceiling as a backstop if the client key is forged. The default store
 * is this process's memory; with more than one API server pass a shared store (Redis) so a brute force spread over
 * them still adds up (see `counterRetryAfter` and README).
 */

export interface AttemptLimits { perClient: number; global: number; windowMs: number }
export const DEFAULT_LIMITS: AttemptLimits = { perClient: 10, global: 300, windowMs: 15 * 60_000 };

export interface AttemptStore {
  /** Seconds to wait before another try, or 0 when allowed. */
  retryAfter(client: string): number | Promise<number>;
  recordFailure(client: string): void | Promise<void>;
  recordSuccess(client: string): void | Promise<void>;
}

export function createMemoryAttemptStore(cfg: AttemptLimits = DEFAULT_LIMITS, now: () => number = Date.now): AttemptStore {
  const fails = new Map<string, number[]>();
  let globalFails: number[] = [];
  const prune = (list: number[], t: number) => list.filter((x) => x > t - cfg.windowMs);

  return {
    retryAfter(key) {
      const t = now();
      const mine = prune(fails.get(key) ?? [], t);
      globalFails = prune(globalFails, t);
      const oldest = mine.length >= cfg.perClient ? mine[0] : globalFails.length >= cfg.global ? globalFails[0] : null;
      return oldest === null ? 0 : Math.max(1, Math.ceil((oldest + cfg.windowMs - t) / 1000));
    },
    recordFailure(key) {
      const t = now();
      const mine = prune(fails.get(key) ?? [], t);
      mine.push(t);
      fails.set(key, mine);
      globalFails.push(t);
      if (fails.size > 10_000) for (const [k, v] of fails) if (!prune(v, t).length) fails.delete(k);
    },
    recordSuccess(key) {
      fails.delete(key);
    },
  };
}

/**
 * For a shared counter store (Redis): each counter lives one window from its first failure. Given the client's and the
 * global counts and their remaining TTLs, the seconds to wait, or 0.
 */
export function counterRetryAfter(
  c: { mine: number; mineTtlMs: number; global: number; globalTtlMs: number },
  cfg: Pick<AttemptLimits, 'perClient' | 'global'> = DEFAULT_LIMITS,
): number {
  const ttl = c.mine >= cfg.perClient ? c.mineTtlMs : c.global >= cfg.global ? c.globalTtlMs : null;
  return ttl === null ? 0 : Math.max(1, Math.ceil(ttl / 1000));
}
