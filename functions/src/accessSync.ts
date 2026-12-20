/**
 * `syncAccessClaims`: Firestore `access/<uid>` → that user's custom claims.
 *
 * iris-control writes the record; this function mirrors it into the ID token so apps check roles without reading
 * Firestore. When the claims change it bumps `rev` on the record (and `arev` in the claims): the signed-in client
 * watches its own record and force-refreshes its token when `rev` passes the token's `arev`, so a change applies in
 * a second or two. When access goes down it also revokes the user's refresh tokens, and app servers verify admin
 * requests with `checkRevoked`, so a removed admin is cut off at once.
 *
 * The second invocation caused by its own `rev` write finds nothing to change and stops (no loop).
 */
import { getAuth } from 'firebase-admin/auth';
import { FieldValue } from 'firebase-admin/firestore';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import { ACCESS_COLLECTION, parseAccessDoc, planSync } from './shared/accessDoc';

export const syncAccessClaims = onDocumentWritten(ACCESS_COLLECTION + '/{uid}', async (event) => {
  const uid = event.params.uid;
  const after = event.data?.after;
  const raw = after?.exists ? (after.data() as Record<string, any>) : null;
  const doc = parseAccessDoc(raw);

  const setError = async (message: string | null) => {
    if (!after?.exists || (raw?.syncError ?? null) === message) return; // unchanged: don't re-trigger
    await after.ref.update({ syncError: message ?? FieldValue.delete() });
  };

  let user;
  try {
    user = await getAuth().getUser(uid);
  } catch (err: any) {
    if (err?.code === 'auth/user-not-found') return setError('No Firebase user with this id.');
    throw err;
  }

  let plan;
  try {
    plan = planSync(doc, user.customClaims, user.email);
  } catch (err: any) {
    return setError(String(err?.message ?? err));
  }

  if (plan.claims) {
    await getAuth().setCustomUserClaims(uid, plan.claims);
    if (plan.revoke) await getAuth().revokeRefreshTokens(uid);
    console.log('syncAccessClaims', { uid, rev: plan.rev, revoked: plan.revoke });
  }
  if (!after?.exists) return;
  if (plan.claims || raw?.syncError) {
    await after.ref.update({ rev: plan.rev, syncedAt: Date.now(), syncError: FieldValue.delete() });
  }
});
