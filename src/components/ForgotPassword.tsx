import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type TextStyle } from 'react-native';

interface Props {
  email: string;
  /** Sends the email with the link. */
  onSend: (email: string) => Promise<void>;
  disabled?: boolean;
  textStyle?: StyleProp<TextStyle>;
}

/** "Forgot your password?" under the password box: emails a link to the address already typed, and says so in its place. */
export function ForgotPassword({ email, onSend, disabled, textStyle }: Props) {
  const [state, setState] = useState<{ for: string; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const to = email.trim();
  const send = async () => {
    if (busy) return;
    if (!/^\S+@\S+\.\S+$/.test(to)) return setState({ for: to, text: 'Type your email above first, then press here again.' });
    setBusy(true);
    try {
      await onSend(to);
      // The same words whether or not the address has an account, so nobody can find out who does.
      setState({ for: to, text: `If ${to} has an account, a link to set a new password is on its way. Check your spam folder too.` });
    } catch (err) {
      const code = (err as { code?: string })?.code;
      console.warn('password reset failed', code ?? err);
      setState({ for: to, text: code === 'auth/too-many-requests' ? 'Too many tries. Wait a few minutes and try again.' : 'That didn’t work. Check your connection and try again.' });
    } finally { setBusy(false); }
  };
  const said = state?.for === to ? state.text : null;
  return (
    <Pressable onPress={send} disabled={disabled || busy} accessibilityRole="button" accessibilityLabel="Forgot your password?" hitSlop={8} style={styles.press}>
      <Text style={[textStyle, styles.text]} accessibilityLiveRegion="polite">{busy ? 'Sending…' : said ?? 'Forgot your password?'}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  press: { marginTop: 10, minHeight: 24, alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
});
