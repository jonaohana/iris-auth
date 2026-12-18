import { createContext, useContext } from 'react';
import { Platform, type TextStyle, type ViewStyle } from 'react-native';

/**
 * An app's own colours for LoginScreen (opt-in; without it the package's default look is unchanged). Primary
 * buttons (email, Sign In, phone) take the accent; with `socialStyle: 'outline'` the Google / Facebook / Apple
 * buttons become the app's surface with a border, keeping each brand's own coloured mark.
 */
export interface LoginLook {
  accent?: string;
  /** Web: a CSS background-image for primary buttons (e.g. a linear-gradient). */
  accentGradient?: string;
  accentText?: string;
  socialStyle?: 'brand' | 'outline';
  surface?: string;
  border?: string;
  text?: string;
  mutedText?: string;
  inputBg?: string;
  inputBorder?: string;
  /** Corner radius of buttons and inputs. */
  radius?: number;
}

export const LoginLookContext = createContext<LoginLook | null>(null);
export const useLoginLook = () => useContext(LoginLookContext);

const BRAND_MARK: Record<string, string> = { google: '#4285F4', facebook: '#1877F2', apple: '#000000' };

/** Style overrides for one AuthButton under a look (empty without one). */
export function lookButton(look: LoginLook | null, provider: string): { button: ViewStyle[]; text: TextStyle[]; icon?: string; lineUp?: boolean } {
  if (!look) return { button: [], text: [] };
  const lineUp = true;
  const radius = look.radius != null ? { borderRadius: look.radius } : {};
  if (provider === 'email' || provider === 'phone') {
    return {
      button: [{ ...radius, backgroundColor: look.accent ?? undefined, ...(Platform.OS === 'web' && look.accentGradient ? ({ backgroundImage: look.accentGradient } as any) : {}) }],
      text: [{ color: look.accentText ?? '#ffffff' }],
      lineUp,
    };
  }
  if (look.socialStyle === 'outline') {
    return {
      button: [{ ...radius, backgroundColor: look.surface ?? '#ffffff', borderWidth: 1, borderColor: look.border ?? 'rgba(0,0,0,0.12)' }],
      text: [{ color: look.text ?? '#111111' }],
      icon: provider === 'apple' ? look.text : BRAND_MARK[provider],
      lineUp,
    };
  }
  return { button: [radius], text: [], lineUp };
}
