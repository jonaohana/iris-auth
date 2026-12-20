import { type TextStyle, type ViewStyle } from 'react-native';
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
export declare const LoginLookContext: import("react").Context<LoginLook>;
export declare const useLoginLook: () => LoginLook;
/** Style overrides for one AuthButton under a look (empty without one). */
export declare function lookButton(look: LoginLook | null, provider: string): {
    button: ViewStyle[];
    text: TextStyle[];
    icon?: string;
    lineUp?: boolean;
};
//# sourceMappingURL=loginLook.d.ts.map