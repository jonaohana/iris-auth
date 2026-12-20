import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { onIdTokenChanged, signOut, type Auth } from 'firebase/auth';
import { AuthProvider } from '../contexts/AuthContext';
import { LoginScreen } from '../components/LoginScreen';
import type { AuthConfig, LoginScreenProps } from '../types';
import type { SiteAccessAccount } from './types';

/**
 * The "sign in instead" side of the site password, with the shared iris sign-in (Google, Apple, email, phone) against
 * the app's Firebase `auth`. Pass the same `config` the app gives AuthProvider, and LoginScreen props for its look.
 */
export function firebaseSiteAccount(auth: Auth, config: AuthConfig, loginProps: Partial<LoginScreenProps> = {}): SiteAccessAccount {
  let restored = false;
  const restoredOnce = new Promise<void>((resolve) => {
    const off = onIdTokenChanged(auth, () => { restored = true; off(); resolve(); });
  });
  return {
    async getIdToken() {
      if (!restored) await Promise.race([restoredOnce, new Promise((r) => setTimeout(r, 3000))]);
      return auth.currentUser ? auth.currentUser.getIdToken() : null;
    },
    onChange(listener) {
      let first = true;
      // onIdTokenChanged fires once at once with the current state: skip that, only changes matter here.
      return onIdTokenChanged(auth, () => { if (first) { first = false; return; } listener(); });
    },
    signOut: () => signOut(auth),
    renderSignIn: ({ appName, onCancel }) => (
      <AuthProvider auth={auth} config={config}>
        <View style={[styles.fill, Platform.OS === 'web' && ({ minHeight: '100vh' } as any)]}>
          <LoginScreen appName={appName} {...loginProps} />
          <Pressable accessibilityRole="button" onPress={onCancel} style={styles.back} hitSlop={8}>
            <Text style={styles.backText}>Use the password instead</Text>
          </Pressable>
        </View>
      </AuthProvider>
    ),
  };
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  back: { position: 'absolute', top: 16, left: 16, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)' },
  backText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
});
