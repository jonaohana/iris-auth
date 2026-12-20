import React, { type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { LoginLook } from '../components/loginLook';
import type { SiteAccessScreenProps } from './types';
import { useSiteAccessForm } from './useSiteAccessForm';

/** The default splash's words and pictures; every app can set its own without writing a screen. */
export interface SplashCopy {
  /** Default: "<App> isn't open yet". */
  title?: string;
  /** Default: "Enter the password to come in." */
  message?: string;
  /** Logo or wordmark above the card. */
  brand?: ReactNode;
  /** Full-page backdrop behind everything (an image, an animation). */
  backdrop?: ReactNode;
  /** Page colour when there is no backdrop. */
  background?: string;
}

const CONTROL_HEIGHT = 44;

/** A plain, themable splash: page, optional logo, one card with the form. Apps that want more pass `renderScreen`. */
export function DefaultSiteAccessScreen(props: SiteAccessScreenProps & SplashCopy & { look?: LoginLook }) {
  const { look, brand, backdrop, unreachable, needsUsername, appName } = props;
  const form = useSiteAccessForm(props);
  const c = {
    page: props.background ?? '#0f1115',
    card: look?.surface ?? '#ffffff',
    border: look?.border ?? 'rgba(0,0,0,0.12)',
    text: look?.text ?? '#111111',
    muted: look?.mutedText ?? '#5f6368',
    accent: look?.accent ?? '#4285F4',
    accentText: look?.accentText ?? '#ffffff',
    inputBg: look?.inputBg ?? '#ffffff',
    inputBorder: look?.inputBorder ?? '#dadce0',
    radius: look?.radius ?? 10,
  };
  const field = [styles.input, { color: c.text, backgroundColor: c.inputBg, borderColor: form.error ? '#d93025' : c.inputBorder, borderRadius: c.radius }];
  const accentBg = Platform.OS === 'web' && look?.accentGradient ? ({ backgroundImage: look.accentGradient } as any) : null;

  return (
    <View style={[styles.page, { backgroundColor: backdrop ? 'transparent' : c.page }, Platform.OS === 'web' && ({ minHeight: '100vh' } as any)]}>
      {backdrop ? <View style={FILL} pointerEvents="none">{backdrop}</View> : null}
      <View style={styles.column}>
        {brand ? <View style={styles.brand}>{brand}</View> : null}
        <View style={[styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius + 6 }]}>
          <Text style={[styles.title, { color: c.text }]} accessibilityRole="header">
            {unreachable ? `Can't reach ${appName}` : props.title ?? `${appName} isn't open yet`}
          </Text>
          <Text style={[styles.body, { color: c.muted }]}>
            {unreachable ? 'The server is not answering. Check your connection and try again.' : props.message ?? (props.needsPassword ? 'Enter the password to come in.' : 'Sign in with an invited account to come in.')}
          </Text>
          {props.notice ? <Text style={styles.notice} accessibilityLiveRegion="polite">{props.notice}</Text> : null}
          {unreachable ? (
            <Pressable accessibilityRole="button" onPress={props.onRetry} style={[styles.button, { backgroundColor: c.accent, borderRadius: c.radius }, accentBg]}>
              <Text style={[styles.buttonText, { color: c.accentText }]}>Try again</Text>
            </Pressable>
          ) : (
            <>
              {props.needsPassword ? (
                <>
                  {needsUsername ? (
                    <View style={styles.fieldWrap}>
                      <Text style={[styles.label, { color: c.text }]}>Username</Text>
                      <TextInput
                        style={field} value={form.username} onChangeText={form.setUsername} editable={!form.busy}
                        autoCapitalize="none" autoCorrect={false} autoComplete="username" textContentType="username"
                        returnKeyType="next" accessibilityLabel="Username" autoFocus
                      />
                    </View>
                  ) : null}
                  <View style={styles.fieldWrap}>
                    <Text style={[styles.label, { color: c.text }]}>Password</Text>
                    <TextInput
                      style={field} value={form.password} onChangeText={form.setPassword} onSubmitEditing={form.submit}
                      secureTextEntry autoCapitalize="none" autoCorrect={false} autoComplete="current-password"
                      textContentType="password" returnKeyType="go" editable={!form.busy} accessibilityLabel="Password"
                      autoFocus={!needsUsername}
                    />
                    {form.error ? <Text style={styles.error} accessibilityLiveRegion="polite">{form.error}</Text> : null}
                  </View>
                  <Pressable
                    accessibilityRole="button" accessibilityState={{ disabled: !form.canSubmit, busy: form.busy }}
                    disabled={!form.canSubmit} onPress={form.submit}
                    style={[styles.button, { backgroundColor: c.accent, borderRadius: c.radius, opacity: form.canSubmit || form.busy ? 1 : 0.5 }, accentBg]}
                  >
                    {form.busy ? <ActivityIndicator color={c.accentText} /> : <Text style={[styles.buttonText, { color: c.accentText }]}>Come in</Text>}
                  </Pressable>
                </>
              ) : null}
              {props.canSignIn ? (
                <Pressable
                  accessibilityRole="button" onPress={props.onSignIn}
                  style={[styles.button, styles.outline, { borderColor: c.border, borderRadius: c.radius }]}
                >
                  <Text style={[styles.buttonText, { color: c.text }]}>Sign in with your account</Text>
                </Pressable>
              ) : null}
            </>
          )}
        </View>
      </View>
    </View>
  );
}

const FILL: any = Platform.OS === 'web' ? { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 } : StyleSheet.absoluteFill;

const styles = StyleSheet.create({
  page: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 20 },
  column: { width: '100%', maxWidth: 420, gap: 14, zIndex: 1 },
  brand: { alignItems: 'center' },
  card: { padding: 20, gap: 12, borderWidth: 1 },
  title: { fontSize: 20, fontWeight: '700' },
  body: { fontSize: 15, lineHeight: 21 },
  fieldWrap: { gap: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  input: { height: CONTROL_HEIGHT, borderWidth: 1, paddingHorizontal: 12, fontSize: 16 },
  error: { fontSize: 12, color: '#d93025' },
  notice: { fontSize: 13, lineHeight: 18, color: '#d93025' },
  outline: { borderWidth: 1, backgroundColor: 'transparent' },
  button: { height: CONTROL_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  buttonText: { fontSize: 16, fontWeight: '700' },
});
