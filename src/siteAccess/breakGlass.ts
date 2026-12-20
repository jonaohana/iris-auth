/**
 * Client half of the break-glass (emergency) login. Talks only to the app's own API, never to Firebase, so it works
 * when Firebase is down. The server half is `createBreakGlass` in `@iris/site-access-server` (see SITE_ACCESS.md).
 *
 *   export const breakGlass = createBreakGlassClient({ apiUrl, appName: 'Pixitube', siteAccess });
 *   await breakGlass.login({ email, password, code });   // throws with a message on failure
 *   breakGlass.token();                                    // 'bg1.…' while the session lasts, else null
 */
import type { SiteAccessClient, TokenStorage } from './client';

export interface BreakGlassSessionInfo { token: string; email: string; expiresAt: number }
export interface BreakGlassLoginResult<U = unknown> extends BreakGlassSessionInfo { user?: U; sitePass?: string | null }

export interface BreakGlassClientOptions {
  apiUrl: string;
  appName: string;
  /** Default /api/break-glass/login. */
  path?: string;
  storage?: TokenStorage;
  storageKey?: string;
  /** When the API also returns a site pass, hand it to the site lock so the gate opens too. */
  siteAccess?: Pick<SiteAccessClient, 'adopt'>;
}

const webStorage = (): TokenStorage | null => {
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; } catch { return null; }
};
const originOf = (url: string) => { const m = /^(https?:\/\/[^/]+)/i.exec(url); return m ? m[1] : ''; };

export function createBreakGlassClient(opts: BreakGlassClientOptions) {
  const storage = opts.storage ?? webStorage();
  const key = opts.storageKey ?? `${opts.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:breakGlass`;
  const listeners = new Set<(s: BreakGlassSessionInfo | null) => void>();
  let session: BreakGlassSessionInfo | null = null;

  const read = (raw: string | null) => {
    try {
      const s = raw ? JSON.parse(raw) : null;
      session = s && typeof s.token === 'string' && typeof s.expiresAt === 'number' && s.expiresAt > Date.now() ? s : null;
    } catch { session = null; }
  };
  const first = storage?.getItem(key) ?? null;
  const ready: Promise<void> = first instanceof Promise ? first.then(read).catch(() => {}) : (read(first), Promise.resolve());

  function set(next: BreakGlassSessionInfo | null) {
    session = next;
    try { if (next) storage?.setItem(key, JSON.stringify(next)); else storage?.removeItem(key); } catch { /* private mode */ }
    listeners.forEach((l) => l(next));
  }

  const current = () => {
    if (session && session.expiresAt <= Date.now()) set(null);
    return session;
  };

  return {
    ready,
    session: current,
    token: () => current()?.token ?? null,
    active: () => !!current(),
    subscribe(l: (s: BreakGlassSessionInfo | null) => void) { listeners.add(l); return () => { listeners.delete(l); }; },
    /** Ends the emergency session on this device (its token simply expires on the server). */
    clear: () => set(null),

    async login<U = unknown>(input: { email: string; password: string; code: string }): Promise<BreakGlassLoginResult<U>> {
      let res: Response;
      try {
        res = await fetch(`${originOf(opts.apiUrl)}${opts.path ?? '/api/break-glass/login'}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(input),
        });
      } catch {
        throw new Error('Could not reach the server.');
      }
      const body = await res.json().catch(() => null);
      if (res.status === 429) throw new Error(body?.error || 'Too many tries. Wait and try again.');
      if (res.status === 404) throw new Error('Emergency sign-in is not set up on this server.');
      if (!res.ok || typeof body?.token !== 'string') throw new Error('Emergency sign-in failed.');
      if (body.sitePass) opts.siteAccess?.adopt(body.sitePass);
      set({ token: body.token, email: body.email, expiresAt: body.expiresAt });
      return body as BreakGlassLoginResult<U>;
    },
  };
}

export type BreakGlassClient = ReturnType<typeof createBreakGlassClient>;
