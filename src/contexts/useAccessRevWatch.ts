import { useEffect, useRef } from 'react';
import type { Auth } from 'firebase/auth';
import { ACCESS_COLLECTION, ACCESS_REV_CLAIM } from '../access/accessDoc';

/**
 * Instant role changes. Watches the signed-in user's own Firestore record (`access/<uid>`, readable only by them)
 * and calls `refresh` (a forced ID-token refresh) as soon as the record's `rev` is newer than the token's `arev`
 * claim, i.e. the sync function has just written new claims. A removed record also triggers one refresh.
 * Missing permission or Firestore being unavailable only logs once: roles then update on the hourly token refresh.
 */
export function useAccessRevWatch(
  auth: Auth,
  uid: string | null | undefined,
  claims: Record<string, any> | null | undefined,
  refresh: () => Promise<void>,
  enabled = true,
): void {
  const tokenRev = useRef(0);
  tokenRev.current = Number(claims?.[ACCESS_REV_CLAIM]) || 0;
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  useEffect(() => {
    if (!enabled || !uid) return undefined;
    let unsub: (() => void) | undefined;
    let cancelled = false;
    let asked = -1;
    (async () => {
      try {
        const fs = await import('firebase/firestore');
        if (cancelled) return;
        const db = fs.getFirestore(auth.app);
        unsub = fs.onSnapshot(
          fs.doc(db, ACCESS_COLLECTION, uid),
          (snap) => {
            const rev = snap.exists() ? Number(snap.data()?.rev) || 0 : 0;
            const behind = snap.exists() ? rev > tokenRev.current : tokenRev.current > 0;
            if (!behind || asked === rev) return;
            asked = rev; // one refresh per revision, even if it fails
            refreshRef.current().catch((err) => console.warn('[@iris/auth] Could not refresh roles:', err?.message ?? err));
          },
          (err) => console.warn('[@iris/auth] Not watching access record (roles refresh hourly instead):', err?.message ?? err),
        );
      } catch (err: any) {
        console.warn('[@iris/auth] Firestore unavailable, roles refresh hourly:', err?.message ?? err);
      }
    })();
    return () => { cancelled = true; unsub?.(); };
  }, [auth, uid, enabled]);
}
