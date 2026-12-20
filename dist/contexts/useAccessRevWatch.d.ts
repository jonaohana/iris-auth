import type { Auth } from 'firebase/auth';
/**
 * Instant role changes. Watches the signed-in user's own Firestore record (`access/<uid>`, readable only by them)
 * and calls `refresh` (a forced ID-token refresh) as soon as the record's `rev` is newer than the token's `arev`
 * claim, i.e. the sync function has just written new claims. A removed record also triggers one refresh.
 * Missing permission or Firestore being unavailable only logs once: roles then update on the hourly token refresh.
 */
export declare function useAccessRevWatch(auth: Auth, uid: string | null | undefined, claims: Record<string, any> | null | undefined, refresh: () => Promise<void>, enabled?: boolean): void;
//# sourceMappingURL=useAccessRevWatch.d.ts.map