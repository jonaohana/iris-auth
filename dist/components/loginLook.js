"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.useLoginLook = exports.LoginLookContext = void 0;
exports.lookButton = lookButton;
const react_1 = require("react");
const react_native_1 = require("react-native");
exports.LoginLookContext = (0, react_1.createContext)(null);
const useLoginLook = () => (0, react_1.useContext)(exports.LoginLookContext);
exports.useLoginLook = useLoginLook;
const BRAND_MARK = { google: '#4285F4', facebook: '#1877F2', apple: '#000000' };
/** Style overrides for one AuthButton under a look (empty without one). */
function lookButton(look, provider) {
    if (!look)
        return { button: [], text: [] };
    const lineUp = true;
    const radius = look.radius != null ? { borderRadius: look.radius } : {};
    if (provider === 'email' || provider === 'phone') {
        return {
            button: [{ ...radius, backgroundColor: look.accent ?? undefined, ...(react_native_1.Platform.OS === 'web' && look.accentGradient ? { backgroundImage: look.accentGradient } : {}) }],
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
