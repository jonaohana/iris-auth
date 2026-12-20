"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.firebaseSiteAccount = firebaseSiteAccount;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const auth_1 = require("firebase/auth");
const AuthContext_1 = require("../contexts/AuthContext");
const LoginScreen_1 = require("../components/LoginScreen");
/**
 * The "sign in instead" side of the site password, with the shared iris sign-in (Google, Apple, email, phone) against
 * the app's Firebase `auth`. Pass the same `config` the app gives AuthProvider, and LoginScreen props for its look.
 */
function firebaseSiteAccount(auth, config, loginProps = {}) {
    let restored = false;
    const restoredOnce = new Promise((resolve) => {
        const off = (0, auth_1.onIdTokenChanged)(auth, () => { restored = true; off(); resolve(); });
    });
    return {
        async getIdToken() {
            if (!restored)
                await Promise.race([restoredOnce, new Promise((r) => setTimeout(r, 3000))]);
            return auth.currentUser ? auth.currentUser.getIdToken() : null;
        },
        onChange(listener) {
            let first = true;
            // onIdTokenChanged fires once at once with the current state: skip that, only changes matter here.
            return (0, auth_1.onIdTokenChanged)(auth, () => { if (first) {
                first = false;
                return;
            } listener(); });
        },
        signOut: () => (0, auth_1.signOut)(auth),
        renderSignIn: ({ appName, onCancel }) => (react_1.default.createElement(AuthContext_1.AuthProvider, { auth: auth, config: config },
            react_1.default.createElement(react_native_1.View, { style: [styles.fill, react_native_1.Platform.OS === 'web' && { minHeight: '100vh' }] },
                react_1.default.createElement(LoginScreen_1.LoginScreen, { appName: appName, ...loginProps }),
                react_1.default.createElement(react_native_1.Pressable, { accessibilityRole: "button", onPress: onCancel, style: styles.back, hitSlop: 8 },
                    react_1.default.createElement(react_native_1.Text, { style: styles.backText }, "Use the password instead"))))),
    };
}
const styles = react_native_1.StyleSheet.create({
    fill: { flex: 1 },
    back: { position: 'absolute', top: 16, left: 16, minHeight: 44, justifyContent: 'center', paddingHorizontal: 12, borderRadius: 22, backgroundColor: 'rgba(0,0,0,0.45)' },
    backText: { color: '#ffffff', fontSize: 14, fontWeight: '600' },
});
