"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.DefaultSiteAccessScreen = DefaultSiteAccessScreen;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const useSiteAccessForm_1 = require("./useSiteAccessForm");
const CONTROL_HEIGHT = 44;
/** A plain, themable splash: page, optional logo, one card with the form. Apps that want more pass `renderScreen`. */
function DefaultSiteAccessScreen(props) {
    const { look, brand, backdrop, unreachable, needsUsername, appName } = props;
    const form = (0, useSiteAccessForm_1.useSiteAccessForm)(props);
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
    const accentBg = react_native_1.Platform.OS === 'web' && look?.accentGradient ? { backgroundImage: look.accentGradient } : null;
    return (react_1.default.createElement(react_native_1.View, { style: [styles.page, { backgroundColor: backdrop ? 'transparent' : c.page }, react_native_1.Platform.OS === 'web' && { minHeight: '100vh' }] },
        backdrop ? react_1.default.createElement(react_native_1.View, { style: FILL, pointerEvents: "none" }, backdrop) : null,
        react_1.default.createElement(react_native_1.View, { style: styles.column },
            brand ? react_1.default.createElement(react_native_1.View, { style: styles.brand }, brand) : null,
            react_1.default.createElement(react_native_1.View, { style: [styles.card, { backgroundColor: c.card, borderColor: c.border, borderRadius: c.radius + 6 }] },
                react_1.default.createElement(react_native_1.Text, { style: [styles.title, { color: c.text }], accessibilityRole: "header" }, unreachable ? `Can't reach ${appName}` : props.title ?? `${appName} isn't open yet`),
                react_1.default.createElement(react_native_1.Text, { style: [styles.body, { color: c.muted }] }, unreachable ? 'The server is not answering. Check your connection and try again.' : props.message ?? (props.needsPassword ? 'Enter the password to come in.' : 'Sign in with an invited account to come in.')),
                props.notice ? react_1.default.createElement(react_native_1.Text, { style: styles.notice, accessibilityLiveRegion: "polite" }, props.notice) : null,
                unreachable ? (react_1.default.createElement(react_native_1.Pressable, { accessibilityRole: "button", onPress: props.onRetry, style: [styles.button, { backgroundColor: c.accent, borderRadius: c.radius }, accentBg] },
                    react_1.default.createElement(react_native_1.Text, { style: [styles.buttonText, { color: c.accentText }] }, "Try again"))) : (react_1.default.createElement(react_1.default.Fragment, null,
                    props.needsPassword ? (react_1.default.createElement(react_1.default.Fragment, null,
                        needsUsername ? (react_1.default.createElement(react_native_1.View, { style: styles.fieldWrap },
                            react_1.default.createElement(react_native_1.Text, { style: [styles.label, { color: c.text }] }, "Username"),
                            react_1.default.createElement(react_native_1.TextInput, { style: field, value: form.username, onChangeText: form.setUsername, editable: !form.busy, autoCapitalize: "none", autoCorrect: false, autoComplete: "username", textContentType: "username", returnKeyType: "next", accessibilityLabel: "Username", autoFocus: true }))) : null,
                        react_1.default.createElement(react_native_1.View, { style: styles.fieldWrap },
                            react_1.default.createElement(react_native_1.Text, { style: [styles.label, { color: c.text }] }, "Password"),
                            react_1.default.createElement(react_native_1.TextInput, { style: field, value: form.password, onChangeText: form.setPassword, onSubmitEditing: form.submit, secureTextEntry: true, autoCapitalize: "none", autoCorrect: false, autoComplete: "current-password", textContentType: "password", returnKeyType: "go", editable: !form.busy, accessibilityLabel: "Password", autoFocus: !needsUsername }),
                            form.error ? react_1.default.createElement(react_native_1.Text, { style: styles.error, accessibilityLiveRegion: "polite" }, form.error) : null),
                        react_1.default.createElement(react_native_1.Pressable, { accessibilityRole: "button", accessibilityState: { disabled: !form.canSubmit, busy: form.busy }, disabled: !form.canSubmit, onPress: form.submit, style: [styles.button, { backgroundColor: c.accent, borderRadius: c.radius, opacity: form.canSubmit || form.busy ? 1 : 0.5 }, accentBg] }, form.busy ? react_1.default.createElement(react_native_1.ActivityIndicator, { color: c.accentText }) : react_1.default.createElement(react_native_1.Text, { style: [styles.buttonText, { color: c.accentText }] }, "Come in")))) : null,
                    props.canSignIn ? (react_1.default.createElement(react_native_1.Pressable, { accessibilityRole: "button", onPress: props.onSignIn, style: [styles.button, styles.outline, { borderColor: c.border, borderRadius: c.radius }] },
                        react_1.default.createElement(react_native_1.Text, { style: [styles.buttonText, { color: c.text }] }, "Sign in with your account"))) : null))))));
}
const FILL = react_native_1.Platform.OS === 'web' ? { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0 } : react_native_1.StyleSheet.absoluteFill;
const styles = react_native_1.StyleSheet.create({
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
