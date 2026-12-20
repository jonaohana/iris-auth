"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.EMERGENCY_TAPS = void 0;
exports.useTripleTap = useTripleTap;
exports.BackgroundTapCatcher = BackgroundTapCatcher;
exports.EmergencyLoginCard = EmergencyLoginCard;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
/** Three taps within this window on the page background reveal the emergency form. */
exports.EMERGENCY_TAPS = 3;
const TAP_WINDOW_MS = 1200;
/** Counts quick taps; calls `onReveal` on the third. Only hides the form: the security is on the server. */
function useTripleTap(onReveal) {
    const taps = (0, react_1.useRef)([]);
    return () => {
        const t = Date.now();
        taps.current = [...taps.current.filter((x) => t - x < TAP_WINDOW_MS), t];
        if (taps.current.length >= exports.EMERGENCY_TAPS) {
            taps.current = [];
            onReveal();
        }
    };
}
/** A transparent layer behind the card that catches taps on the background. */
function BackgroundTapCatcher({ onPress }) {
    return (react_1.default.createElement(react_native_1.Pressable, { onPress: onPress, accessible: false, focusable: false, style: [react_native_1.StyleSheet.absoluteFill, react_native_1.Platform.OS === 'web' ? { position: 'fixed', cursor: 'default' } : null] }));
}
/** The hidden emergency sign-in: email, password and the authenticator code. Works without Firebase. */
function EmergencyLoginCard({ onSubmit, onCancel, look, cardColor }) {
    const [email, setEmail] = (0, react_1.useState)('');
    const [password, setPassword] = (0, react_1.useState)('');
    const [code, setCode] = (0, react_1.useState)('');
    const [busy, setBusy] = (0, react_1.useState)(false);
    const [error, setError] = (0, react_1.useState)(null);
    const ready = !!email.trim() && !!password && /^\d{6}$/.test(code.trim()) && !busy;
    const submit = async () => {
        if (!ready)
            return;
        setBusy(true);
        setError(null);
        try {
            const msg = await onSubmit({ email: email.trim(), password, code: code.trim() });
            if (typeof msg === 'string' && msg)
                setError(msg);
        }
        catch (e) {
            setError(e instanceof Error && e.message ? e.message : 'Emergency sign-in failed');
        }
        finally {
            setBusy(false);
            setPassword('');
            setCode('');
        }
    };
    const text = look?.text ?? '#111111';
    const muted = look?.mutedText ?? '#555555';
    const input = [styles.input, { color: text, backgroundColor: look?.inputBg ?? '#ffffff', borderColor: look?.inputBorder ?? 'rgba(0,0,0,0.15)' }, look?.radius != null && { borderRadius: look.radius }];
    return (react_1.default.createElement(react_native_1.View, { style: [styles.card, { backgroundColor: cardColor ?? 'rgba(255,255,255,0.96)' }] },
        react_1.default.createElement(react_native_1.Text, { style: [styles.title, { color: text }] }, "Emergency sign-in"),
        react_1.default.createElement(react_native_1.Text, { style: [styles.note, { color: muted }] }, "For owners when normal sign-in is down. Every attempt is logged."),
        react_1.default.createElement(react_native_1.TextInput, { style: input, placeholder: "Email", placeholderTextColor: muted, value: email, onChangeText: setEmail, autoCapitalize: "none", autoCorrect: false, keyboardType: "email-address", textContentType: "username", autoComplete: "off" }),
        react_1.default.createElement(react_native_1.TextInput, { style: input, placeholder: "Emergency password", placeholderTextColor: muted, value: password, onChangeText: setPassword, secureTextEntry: true, autoCapitalize: "none", autoCorrect: false, textContentType: "password", autoComplete: "off" }),
        react_1.default.createElement(react_native_1.TextInput, { style: input, placeholder: "6-digit code", placeholderTextColor: muted, value: code, onChangeText: (v) => setCode(v.replace(/\D/g, '').slice(0, 6)), keyboardType: "number-pad", textContentType: "oneTimeCode", autoComplete: "one-time-code", maxLength: 6, onSubmitEditing: submit }),
        error ? react_1.default.createElement(react_native_1.Text, { style: styles.error }, error) : null,
        react_1.default.createElement(react_native_1.Pressable, { onPress: submit, disabled: !ready, accessibilityRole: "button", accessibilityLabel: "Sign in", style: [styles.button, { backgroundColor: look?.accent ?? '#111111', opacity: ready ? 1 : 0.5 }, look?.radius != null && { borderRadius: look.radius }] }, busy ? react_1.default.createElement(react_native_1.ActivityIndicator, { color: look?.accentText ?? '#ffffff' }) : react_1.default.createElement(react_native_1.Text, { style: [styles.buttonText, { color: look?.accentText ?? '#ffffff' }] }, "Sign in")),
        react_1.default.createElement(react_native_1.Pressable, { onPress: onCancel, accessibilityRole: "button", style: styles.cancel },
            react_1.default.createElement(react_native_1.Text, { style: [styles.cancelText, { color: muted }] }, "Back to normal sign-in"))));
}
const styles = react_native_1.StyleSheet.create({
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
