import React, { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import type { LoginLook } from '../components/loginLook';
import type { SiteAccessClient, SiteAccessStatus } from './client';
import type { SiteAccessAccount, SiteAccessScreenProps } from './types';
import { DefaultSiteAccessScreen, type SplashCopy } from './DefaultSiteAccessScreen';

type GateState = 'checking' | 'locked' | 'unreachable' | 'signin' | 'open';

export interface SiteAccessGateProps extends SplashCopy {
  client: SiteAccessClient;
  children: ReactNode;
  /** "Sign in instead" (listed accounts and app admins): usually `firebaseSiteAccount(auth, config)`. */
  account?: SiteAccessAccount;
  /** The app's own splash. It gets the gate's props; `useSiteAccessForm(props)` gives it the form state. */
  renderScreen?: (props: SiteAccessScreenProps) => ReactNode;
  /** Colours for the default splash (the same `look` LoginScreen takes). */
  look?: LoginLook;
  /** Default true on every platform. */
  enabled?: boolean;
}

/** Web: tell search engines not to index a locked site (the API also sends X-Robots-Tag). */
function markNoIndex() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  if (document.querySelector('meta[name="robots"][data-site-access]')) return;
  const m = document.createElement('meta');
  m.name = 'robots';
  m.content = 'noindex, nofollow';
  m.setAttribute('data-site-access', '');
  document.head.appendChild(m);
}

const NOT_ALLOWED = "That account doesn't have access. Ask for an invite, or use the password.";

/**
 * Until the visitor has a valid pass nothing inside mounts (so no API calls fire) and the splash shows. The API decides
 * whether the site is locked and which ways in are open (password, signing in with an allowed account).
 */
export function SiteAccessGate({ client, children, account, renderScreen, look, enabled = true, ...copy }: SiteAccessGateProps) {
  const [state, setState] = useState<GateState>(() => (!enabled || client.hasFreshToken() ? 'open' : 'checking'));
  const [status, setStatus] = useState<SiteAccessStatus | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  /** Try the signed-in account (if any). `loud`: say so when it isn't allowed. */
  const tryAccount = useCallback(async (loud: boolean) => {
    if (!account) return false;
    const idToken = await account.getIdToken().catch(() => null);
    if (!idToken) return false;
    const result = await client.unlockWithAccount(idToken);
    if (result.ok) { setNotice(null); setState('open'); return true; }
    if (loud) {
      setNotice('reason' in result && result.reason === 'rate' ? 'Too many attempts. Try again in a few minutes.' : NOT_ALLOWED);
      await account.signOut?.().catch(() => {});
      setState('locked');
    }
    return false;
  }, [account, client]);

  const load = useCallback(async () => {
    try {
      const r = await client.status();
      setStatus(r);
      if (r.required) markNoIndex();
      if (!r.required || r.granted) return setState('open');
      // Already signed in with an allowed account: straight in, no splash.
      if (r.signIn && (await tryAccount(false))) return;
      setState('locked');
    } catch (e) {
      console.warn('[site-access] status check failed', e);
      setState('unreachable');
    }
  }, [client, tryAccount]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void client.ready.then(() => {
      if (cancelled) return;
      if (client.hasFreshToken()) { markNoIndex(); setState('open'); } else void load();
    });
    const off = client.onLocked(() => { setState('checking'); void load(); });
    // A pass handed over another way (the emergency sign-in) opens the gate at once.
    const offUnlocked = client.onUnlocked(() => { if (client.hasFreshToken()) { markNoIndex(); setState('open'); } });
    return () => { cancelled = true; off(); offUnlocked(); };
  }, [client, enabled, load]);

  // After a sign-in on the "sign in instead" screen, trade the account for a pass.
  useEffect(() => {
    if (!account || !enabled) return;
    return account.onChange(() => { if (stateRef.current === 'signin') void tryAccount(true); });
  }, [account, enabled, tryAccount]);

  if (state === 'open') return <>{children}</>;
  if (state === 'checking') return null;
  if (state === 'signin' && account) {
    return <>{account.renderSignIn({ appName: client.appName, onCancel: () => setState('locked') })}</>;
  }

  const props: SiteAccessScreenProps = {
    appName: client.appName,
    unreachable: state === 'unreachable',
    needsPassword: status ? status.password : true,
    needsUsername: !!status?.username,
    canSignIn: !!account && !!status?.signIn,
    onSignIn: () => { setNotice(null); setState('signin'); },
    notice,
    onRetry: () => { setState('checking'); void load(); },
    onSubmit: async (password, username) => {
      const result = await client.unlock(password, username);
      if (result.ok) setState('open');
      return result;
    },
  };
  return <>{renderScreen ? renderScreen(props) : <DefaultSiteAccessScreen {...props} {...copy} look={look} />}</>;
}
