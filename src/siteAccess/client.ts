/**
 * Site password (client): keeps the token, adds it to every call to the API, and tells the gate when the API says the
 * site is locked (expired token or a changed password). One client per app:
 *
 *   export const siteAccess = createSiteAccessClient({ apiUrl: ENV.apiUrl, appName: 'Pixitube', storage: AsyncStorage });
 *   siteAccess.install();   // once, before anything calls the API
 */
import {
  DEFAULT_BASE_PATH, SITE_ACCESS_HEADER, isApiRequest, isSiteAccessEndpoint, isSiteLockedBody, isTokenFresh, originOf,
  readUnlockResponse, withTokenParam, type UnlockResult,
} from './pure';

/** AsyncStorage fits. Web defaults to localStorage; native without one keeps the token in memory only. */
export interface TokenStorage {
  getItem(key: string): string | null | Promise<string | null>;
  setItem(key: string, value: string): unknown;
  removeItem(key: string): unknown;
}

export interface SiteAccessClientOptions {
  /** The API's URL (any path on it); only its origin is used. */
  apiUrl: string;
  /** Shown on the default splash and in errors. */
  appName: string;
  basePath?: string;
  storage?: TokenStorage;
  storageKey?: string;
}

export type SiteAccessStatus = {
  required: boolean;
  granted: boolean;
  /** A password way in exists (the control panel may allow listed accounts only). */
  password: boolean;
  username: boolean;
  /** Listed accounts (and app admins) may sign in instead. */
  signIn: boolean;
};

const decode = (b64: string) => (typeof globalThis.atob === 'function' ? globalThis.atob(b64) : '');

function webStorage(): TokenStorage | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function createSiteAccessClient(opts: SiteAccessClientOptions) {
  const basePath = opts.basePath ?? DEFAULT_BASE_PATH;
  const origin = originOf(opts.apiUrl) ?? '';
  const storage = opts.storage ?? webStorage();
  const key = opts.storageKey ?? `${opts.appName.toLowerCase().replace(/[^a-z0-9]+/g, '-')}:siteAccess`;
  const listeners = new Set<() => void>();
  const unlockListeners = new Set<() => void>();
  let token: string | null = null;
  let loaded = false;
  let installed = false;

  // Web's localStorage answers at once, so a returning visitor never sees a blank first frame.
  if (storage) {
    try {
      const v = storage.getItem(key);
      if (typeof v === 'string' || v === null) { token = v as string | null; loaded = true; }
    } catch { loaded = true; }
  } else loaded = true;

  const ready: Promise<void> = loaded ? Promise.resolve() : Promise.resolve(storage!.getItem(key))
    .then((v) => { token = v ?? token; })
    .catch((e) => { console.warn('[site-access] could not read the stored token', e); })
    .then(() => { loaded = true; });

  function setToken(next: string | null) {
    token = next;
    try {
      if (next) storage?.setItem(key, next);
      else storage?.removeItem(key);
    } catch (e) {
      console.warn('[site-access] could not store the token', e);
    }
  }

  function lock() {
    setToken(null);
    listeners.forEach((l) => l());
  }

  async function post(path: string, body: unknown): Promise<UnlockResult> {
    let result: UnlockResult;
    try {
      const res = await fetch(`${origin}${basePath}${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(body),
      });
      result = readUnlockResponse(res.status, await res.json().catch(() => null));
    } catch {
      result = { ok: false, reason: 'network' };
    }
    if ('token' in result) setToken(result.token);
    return result;
  }

  const client = {
    appName: opts.appName,
    /** Resolves once a stored token has been read (instant on web). */
    ready,
    token: () => token,
    hasFreshToken: (now = Date.now()) => isTokenFresh(token, now, decode),
    /** `url` with `?sa=<token>`, for a WebSocket or a media URL (they can't send headers). */
    withToken: (url: string) => withTokenParam(url, token),

    /** Called when the API refuses the token; the gate shows the splash again. */
    onLocked(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    lock,

    /** Use a pass the API handed out another way (the emergency sign-in returns one). */
    adopt(next: string) {
      if (typeof next === 'string' && next) { setToken(next); unlockListeners.forEach((l) => l()); }
    },

    /** Called when a pass arrives through `adopt`; the gate opens. */
    onUnlocked(listener: () => void): () => void {
      unlockListeners.add(listener);
      return () => { unlockListeners.delete(listener); };
    },

    /** Wrap the global fetch once so every API call (app code and iris packages alike) carries the token. */
    install() {
      const g = globalThis as { fetch?: typeof fetch };
      if (installed || typeof g.fetch !== 'function') return;
      installed = true;
      const original = g.fetch.bind(globalThis);
      g.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
        if (!isApiRequest(url, opts.apiUrl)) return original(input, init);
        let request: Promise<Response>;
        if (!token) {
          request = original(input, init);
        } else if (typeof input === 'object' && !(input instanceof URL) && !init) {
          const req = new Request(input);
          req.headers.set(SITE_ACCESS_HEADER, token);
          request = original(req);
        } else {
          const headers = new Headers(init?.headers ?? (typeof input === 'object' && !(input instanceof URL) ? input.headers : undefined));
          headers.set(SITE_ACCESS_HEADER, token);
          request = original(input, { ...init, headers });
        }
        const res = await request;
        if (res.status === 401 && !isSiteAccessEndpoint(url, basePath)) {
          res.clone().json().then((body) => { if (isSiteLockedBody(res.status, body)) lock(); }).catch(() => {});
        }
        return res;
      }) as typeof fetch;
    },

    async status(): Promise<SiteAccessStatus> {
      await ready;
      const headers: Record<string, string> = { Accept: 'application/json' };
      if (token) headers[SITE_ACCESS_HEADER] = token;
      const res = await fetch(`${origin}${basePath}/status`, { headers });
      // An API without the gate (not redeployed yet) locks nothing, so neither does the app.
      if (res.status === 404) return { required: false, granted: true, password: false, username: false, signIn: false };
      if (!res.ok) throw new Error(`Site access status failed (${res.status})`);
      const body = await res.json();
      if (!body.granted) setToken(null);
      // Older APIs don't send `password`: they always had one.
      return {
        required: !!body.required, granted: !!body.granted, password: body.password !== false, username: !!body.username, signIn: !!body.signIn,
      };
    },

    unlock(password: string, username?: string): Promise<UnlockResult> {
      return post('', username === undefined ? { password } : { username, password });
    },

    /** Trade a Firebase ID token for a pass (the account must be listed, or an admin of the app). */
    unlockWithAccount(idToken: string): Promise<UnlockResult> {
      return post('/account', { idToken });
    },
  };
  return client;
}

export type SiteAccessClient = ReturnType<typeof createSiteAccessClient>;
