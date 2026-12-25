// Firebase's own error text ("Firebase: Error (auth/invalid-credential).") in words a person can act on.
const WORDS: Record<string, string> = {
  'auth/invalid-credential': 'That email and password don’t match. Check both and try again.',
  'auth/wrong-password': 'That email and password don’t match. Check both and try again.',
  'auth/user-not-found': 'That email and password don’t match. Check both and try again.',
  'auth/invalid-email': 'That doesn’t look like an email address.',
  'auth/email-already-in-use': 'There is already an account with that email. Sign in instead.',
  'auth/weak-password': 'Pick a longer password: at least 6 characters.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes and try again.',
  'auth/network-request-failed': 'We can’t reach the sign-in service. Check your connection and try again.',
  'auth/popup-closed-by-user': 'The sign-in window was closed before it finished.',
  'auth/cancelled-popup-request': 'The sign-in window was closed before it finished.',
  'auth/popup-blocked': 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.',
  'auth/user-disabled': 'This account has been switched off.',
};

/** Unknown errors are shown as they came. */
export function authWords(error: string): string {
  const code = /auth\/[a-z-]+/.exec(error)?.[0];
  return (code && WORDS[code]) || error;
}
