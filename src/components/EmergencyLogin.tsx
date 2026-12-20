import React, { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LoginLook } from './loginLook';

export interface EmergencyLoginInput { email: string; password: string; code: string }
/** Resolve on success; throw (or return an error message) on failure. The app decides what happens after. */
export type EmergencyLoginHandler = (input: EmergencyLoginInput) => Promise<void | string>;

/** Three taps within this window on the page background reveal the emergency form. */
export const EMERGENCY_TAPS = 3;
const TAP_WINDOW_MS = 1200;

/** Counts quick taps; calls `onReveal` on the third. Only hides the form: the security is on the server. */
export function useTripleTap(onReveal: () => void) {
  const taps = useRef<number[]>([]);
  return () => {
    const t = Date.now();
    taps.current = [...taps.current.filter((x) => t - x < TAP_WINDOW_MS), t];
    if (taps.current.length >= EMERGENCY_TAPS) { taps.current = []; onReveal(); }
  };
}

/** A transparent layer behind the card that catches taps on the background. */
export function BackgroundTapCatcher({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessible={false}
      focusable={false}
      style={[StyleSheet.absoluteFill, Platform.OS === 'web' ? ({ position: 'fixed', cursor: 'default' } as any) : null]}
    />
  );
}

/** The hidden emergency sign-in: email, password and the authenticator code. Works without Firebase. */
export function EmergencyLoginCard({ onSubmit, onCancel, look, cardColor }: {
  onSubmit: EmergencyLoginHandler; onCancel: () => void; look?: LoginLook | null; cardColor?: string;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = !!email.trim() && !!password && /^\d{6}$/.test(code.trim()) && !busy;

  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const msg = await onSubmit({ email: email.trim(), password, code: code.trim() });
      if (typeof msg === 'string' && msg) setError(msg);
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : 'Emergency sign-in failed');
    } finally {
      setBusy(false);
      setPassword('');
      setCode('');
    }
  };

  const text = look?.text ?? '#111111';
  const muted = look?.mutedText ?? '#555555';
  const input = [styles.input, { color: text, backgroundColor: look?.inputBg ?? '#ffffff', borderColor: look?.inputBorder ?? 'rgba(0,0,0,0.15)' }, look?.radius != null && { borderRadius: look.radius }];

  return (
    <View style={[styles.card, { backgroundColor: cardColor ?? 'rgba(255,255,255,0.96)' }]}>
      <Text style={[styles.title, { color: text }]}>Emergency sign-in</Text>
      <Text style={[styles.note, { color: muted }]}>For owners when normal sign-in is down. Every attempt is logged.</Text>
      <TextInput style={input} placeholder="Email" placeholderTextColor={muted} value={email} onChangeText={setEmail}
        autoCapitalize="none" autoCorrect={false} keyboardType="email-address" textContentType="username" autoComplete="off" />
      <TextInput style={input} placeholder="Emergency password" placeholderTextColor={muted} value={password} onChangeText={setPassword}
        secureTextEntry autoCapitalize="none" autoCorrect={false} textContentType="password" autoComplete="off" />
      <TextInput style={input} placeholder="6-digit code" placeholderTextColor={muted} value={code} onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={6} onSubmitEditing={submit} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Pressable onPress={submit} disabled={!ready} accessibilityRole="button" accessibilityLabel="Sign in"
        style={[styles.button, { backgroundColor: look?.accent ?? '#111111', opacity: ready ? 1 : 0.5 }, look?.radius != null && { borderRadius: look.radius }]}>
        {busy ? <ActivityIndicator color={look?.accentText ?? '#ffffff'} /> : <Text style={[styles.buttonText, { color: look?.accentText ?? '#ffffff' }]}>Sign in</Text>}
      </Pressable>
      <Pressable onPress={onCancel} accessibilityRole="button" style={styles.cancel}>
        <Text style={[styles.cancelText, { color: muted }]}>Back to normal sign-in</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 400, alignSelf: 'center', borderRadius: 20, padding: 24, gap: 10 },
  title: { fontSize: 22, fontWeight: '800', textAlign: 'center' },
  note: { fontSize: 13, textAlign: 'center', marginBottom: 6 },
  input: { height: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 14, fontSize: 16 },
  error: { color: '#ef4444', fontSize: 14, textAlign: 'center' },
  button: { height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  cancel: { alignItems: 'center', paddingVertical: 8 },
  cancelText: { fontSize: 14 },
});
