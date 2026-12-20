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
exports.LoginScreen = void 0;
const react_1 = __importStar(require("react"));
const react_native_1 = require("react-native");
const hooks_1 = require("../hooks");
const AuthButton_1 = require("./AuthButton");
const PhoneLoginInput_1 = require("./PhoneLoginInput");
const VantaBackground_1 = require("./VantaBackground");
const theme_1 = require("../theme");
const loginLook_1 = require("./loginLook");
const EmergencyLogin_1 = require("./EmergencyLogin");
const LoginScreen = ({ onLoginSuccess, onGoToApp, showSignUp = true, vanta, backgroundImage, modalOpacity = 0.93, headerTextColor, footerTextColor, appName = 'the Hub', background, aboveCard, fillAboveCard, bottomInset, fitViewport, compactCard, cardColor, textBackdropColor, textShadowColor, look, emergencyLogin, }) => {
    const { signInWithGoogle, signInWithApple, signInWithFacebook, signInWithEmail, signUpWithEmail, error, loading, user, signOut, devPersonas, signInAsDev } = (0, hooks_1.useAuth)();
    const [email, setEmail] = (0, react_1.useState)('');
    const [password, setPassword] = (0, react_1.useState)('');
    const [isSignUp, setIsSignUp] = (0, react_1.useState)(false);
    const [usePhoneAuth, setUsePhoneAuth] = (0, react_1.useState)(false);
    // The email/password (and phone) form stays collapsed behind one button so the
    // social buttons + that button fit without scrolling; tap it to expand.
    const [showEmailForm, setShowEmailForm] = (0, react_1.useState)(false);
    const [localLoading, setLocalLoading] = (0, react_1.useState)(false);
    const { width: windowWidth } = (0, react_native_1.useWindowDimensions)();
    const handleEmailAuth = async () => {
        if (!email || !password) {
            return;
        }
        setLocalLoading(true);
        try {
            if (isSignUp) {
                await signUpWithEmail(email, password);
            }
            else {
                await signInWithEmail(email, password);
            }
            onLoginSuccess?.();
        }
        catch (err) {
            console.error('Email auth error:', err);
        }
        finally {
            setLocalLoading(false);
        }
    };
    const handleGoogleSignIn = async () => {
        setLocalLoading(true);
        try {
            await signInWithGoogle();
            onLoginSuccess?.();
        }
        catch (err) {
            console.error('Google sign-in error:', err);
        }
        finally {
            setLocalLoading(false);
        }
    };
    const handleFacebookSignIn = async () => {
        setLocalLoading(true);
        try {
            await signInWithFacebook();
            onLoginSuccess?.();
        }
        catch (err) {
            console.error('Facebook sign-in error:', err);
        }
        finally {
            setLocalLoading(false);
        }
    };
    const handleAppleSignIn = async () => {
        setLocalLoading(true);
        try {
            await signInWithApple();
            onLoginSuccess?.();
        }
        catch (err) {
            console.error('Apple sign-in error:', err);
        }
        finally {
            setLocalLoading(false);
        }
    };
    const handleSignOut = async () => {
        setLocalLoading(true);
        try {
            await signOut();
        }
        catch (err) {
            console.error('Sign-out error:', err);
        }
        finally {
            setLocalLoading(false);
        }
    };
    // Optional translucent box behind text that sits directly on the card/background (title, "or", links).
    const textBox = textBackdropColor
        ? { backgroundColor: textBackdropColor, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 6, overflow: 'hidden' }
        : null;
    // Optional soft dark glow on text that sits directly on the card/background — lighter-looking than a box.
    const textGlow = textShadowColor
        ? react_native_1.Platform.OS === 'web'
            ? { textShadow: `0 1px 2px ${textShadowColor}, 0 0 14px ${textShadowColor}` }
            : { textShadowColor, textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6 }
        : null;
    // Native + fillAboveCard: the hero takes every pixel above the card and the card goes compact.
    const isWeb = react_native_1.Platform.OS === 'web';
    const compact = (!isWeb && !!fillAboveCard) || (isWeb && !!compactCard);
    // Web: exactly the visible viewport minus the host's fixed chrome — no page scroll.
    // (No `flex: 0` here: react-native-web turns it into flex-basis 0%, which beats
    // `height` in the host's flex column and collapses the screen to nothing.)
    const fitH = isWeb && fitViewport ? `calc(100dvh - ${(fitViewport.top ?? 0) + (fitViewport.bottom ?? 0)}px)` : null;
    const fit = fitH
        ? { minHeight: fitH, height: fitH, maxHeight: fitH, flexBasis: fitH, flexGrow: 0, flexShrink: 0, overflow: 'hidden', paddingVertical: 8 }
        : null;
    // Apple glyph exists only in Apple fonts; elsewhere an icon-only button shows a word instead.
    const appleGlyph = react_native_1.Platform.OS === 'ios'
        || (isWeb && typeof navigator !== 'undefined' && /Mac|iPhone|iPad|iPod/.test(navigator.userAgent || ''));
    // Phone-width web: a little less padding inside the card so the content keeps its room.
    const narrow = isWeb && windowWidth < 480 && !compact;
    const Container = react_native_1.Platform.OS === 'web' ? react_native_1.View : react_native_1.KeyboardAvoidingView;
    const containerProps = react_native_1.Platform.OS === 'web' ? {} : { behavior: 'padding' };
    const inputLook = look ? {
        ...(look.inputBg ? { backgroundColor: look.inputBg } : {}),
        ...(look.inputBorder ? { borderColor: look.inputBorder } : {}),
        ...(look.text ? { color: look.text } : {}),
        ...(look.radius != null ? { borderRadius: look.radius } : {}),
    } : null;
    const formContent = (react_1.default.createElement(react_native_1.View, { style: [
            styles.content,
            (vanta || background) && react_native_1.Platform.OS === 'web' ? [
                styles.contentCard,
                { backgroundColor: cardColor ?? `rgba(255,255,255,${modalOpacity})` },
                compact && styles.contentCardWebCompact,
                narrow && styles.contentNarrow,
            ] : null,
            background && react_native_1.Platform.OS !== 'web' ? [
                styles.contentCardNative,
                { backgroundColor: cardColor ?? `rgba(255,255,255,${modalOpacity})` },
                compact && styles.contentCardCompact,
                compact && bottomInset != null && { marginBottom: bottomInset },
            ] : null,
        ] },
        react_1.default.createElement(react_native_1.View, { style: [styles.header, compact && styles.headerCompact, textBox && { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: textBackdropColor }] },
            react_1.default.createElement(react_native_1.Text, { style: [styles.title, compact && styles.titleCompact, look?.text && { color: look.text }, headerTextColor && { color: headerTextColor }, textGlow] },
                "Welcome to ",
                appName),
            react_1.default.createElement(react_native_1.Text, { style: [styles.subtitle, compact && styles.subtitleCompact, look?.mutedText && { color: look.mutedText }, headerTextColor && { color: headerTextColor }, textGlow] }, "Sign in to continue")),
        error && (react_1.default.createElement(react_native_1.View, { style: styles.errorContainer },
            react_1.default.createElement(react_native_1.Text, { style: styles.errorText }, error))),
        !showEmailForm && (react_1.default.createElement(react_1.default.Fragment, null,
            react_1.default.createElement(react_native_1.View, { style: [styles.socialButtons, compact && { marginBottom: 0, flexDirection: 'row' }] },
                react_1.default.createElement(AuthButton_1.AuthButton, { provider: "google", compact: compact, iconOnly: compact, title: "Continue with Google", onPress: handleGoogleSignIn, loading: localLoading && !email, disabled: localLoading, icon: react_1.default.createElement(react_native_1.Text, { style: styles.googleIcon }, "G") }),
                react_1.default.createElement(AuthButton_1.AuthButton, { provider: "facebook", compact: compact, iconOnly: compact, title: "Continue with Facebook", onPress: handleFacebookSignIn, loading: localLoading && !email, disabled: localLoading, icon: react_1.default.createElement(react_native_1.Text, { style: styles.facebookIcon }, "f") }),
                react_native_1.Platform.OS !== 'android' && (react_1.default.createElement(AuthButton_1.AuthButton, { provider: "apple", compact: compact, iconOnly: compact, title: "Continue with Apple", onPress: handleAppleSignIn, loading: localLoading && !email, disabled: localLoading, 
                    // U+F8FF is the Apple logo on Apple platforms (tofu elsewhere).
                    icon: react_1.default.createElement(react_native_1.Text, { style: [styles.appleIcon, compact && !appleGlyph && { fontSize: 14, fontWeight: '600' }] }, appleGlyph ? '\uF8FF' : compact ? 'Apple' : '') }))),
            react_1.default.createElement(react_native_1.View, { style: [styles.divider, compact && styles.dividerCompact] },
                react_1.default.createElement(react_native_1.View, { style: styles.dividerLine }),
                react_1.default.createElement(react_native_1.Text, { style: [styles.dividerText, textBox, textGlow] }, "or"),
                react_1.default.createElement(react_native_1.View, { style: styles.dividerLine })))),
        devPersonas.length > 0 && !showEmailForm && (react_1.default.createElement(react_native_1.View, { style: styles.devBox },
            react_1.default.createElement(react_native_1.Text, { style: styles.devTitle }, "LOCAL DEV \u2014 SIGN IN AS"),
            react_1.default.createElement(react_native_1.View, { style: styles.devRow }, devPersonas.map((p) => (react_1.default.createElement(react_native_1.Pressable, { key: p.key, onPress: () => signInAsDev(p.key).then(() => onLoginSuccess?.()).catch(() => { }), accessibilityRole: "button", accessibilityLabel: `Sign in as ${p.name}`, style: ({ pressed }) => [styles.devBtn, pressed && { opacity: 0.7 }] },
                react_1.default.createElement(react_native_1.Text, { style: styles.devBtnText }, p.name))))),
            react_1.default.createElement(react_native_1.Text, { style: styles.devNote }, "No password. Works only against a local API."))),
        !showEmailForm ? (react_1.default.createElement(AuthButton_1.AuthButton, { provider: "email", compact: compact, title: "Log in with email / password", onPress: () => setShowEmailForm(true), disabled: localLoading, icon: react_1.default.createElement(react_native_1.Text, { style: styles.emailIcon }, "\u2709") })) : (react_1.default.createElement(react_native_1.View, { style: [styles.emailForm, compact && { marginBottom: 0 }] },
            usePhoneAuth ? (react_1.default.createElement(PhoneLoginInput_1.PhoneLoginInput, { onSuccess: onLoginSuccess })) : (react_1.default.createElement(react_1.default.Fragment, null,
                react_1.default.createElement(react_native_1.TextInput, { style: [styles.input, compact && styles.inputCompact, inputLook], placeholder: "Email", placeholderTextColor: look?.mutedText ?? theme_1.theme.colors.textSecondary, value: email, onChangeText: setEmail, keyboardType: "email-address", autoCapitalize: "none", autoComplete: "email", editable: !localLoading }),
                react_1.default.createElement(react_native_1.TextInput, { style: [styles.input, compact && styles.inputCompact, inputLook], placeholder: "Password", placeholderTextColor: look?.mutedText ?? theme_1.theme.colors.textSecondary, value: password, onChangeText: setPassword, secureTextEntry: true, autoCapitalize: "none", autoComplete: "password", editable: !localLoading }),
                react_1.default.createElement(AuthButton_1.AuthButton, { provider: "email", compact: compact, title: isSignUp ? 'Sign Up' : 'Sign In', onPress: handleEmailAuth, loading: localLoading && !!email, disabled: !email || !password || localLoading }),
                showSignUp && (react_1.default.createElement(react_native_1.Pressable, { onPress: () => setIsSignUp(!isSignUp), disabled: localLoading, style: [styles.toggleButton, compact && styles.toggleButtonCompact] },
                    react_1.default.createElement(react_native_1.Text, { style: [styles.toggleText, look?.mutedText && { color: look.mutedText }, footerTextColor && { color: footerTextColor }, textBox, textGlow] }, isSignUp ? 'Already have an account? Sign In' : "Don't have an account? Sign Up"))))),
            react_1.default.createElement(react_native_1.Pressable, { onPress: () => setUsePhoneAuth(!usePhoneAuth), disabled: localLoading, style: [styles.toggleButton, compact && styles.toggleButtonCompact] },
                react_1.default.createElement(react_native_1.Text, { style: [styles.toggleText, look?.mutedText && { color: look.mutedText }, footerTextColor && { color: footerTextColor }, textBox, textGlow] }, usePhoneAuth ? 'Use email instead' : 'Use phone number instead')),
            react_1.default.createElement(react_native_1.Pressable, { onPress: () => { setShowEmailForm(false); setUsePhoneAuth(false); }, disabled: localLoading, style: [styles.toggleButton, compact && styles.toggleButtonCompact] },
                react_1.default.createElement(react_native_1.Text, { style: [styles.toggleText, look?.mutedText && { color: look.mutedText }, footerTextColor && { color: footerTextColor }, textBox, textGlow] }, "Back to all sign-in options"))))));
    // "Go to app" leaves the login screen; defaults to the same callback a fresh sign-in uses.
    const goToApp = onGoToApp ?? onLoginSuccess;
    const signedInLabel = user?.displayName || user?.email || user?.phoneNumber || 'your account';
    // Logged-in state — shown when returning to /login while already authenticated.
    const loggedInContent = (react_1.default.createElement(react_native_1.View, { style: [
            styles.content,
            (vanta || background) && react_native_1.Platform.OS === 'web' ? [
                styles.contentCard,
                { backgroundColor: cardColor ?? `rgba(255,255,255,${modalOpacity})` }
            ] : null,
            narrow && styles.contentNarrow,
            background && react_native_1.Platform.OS !== 'web' ? [
                styles.contentCardNative,
                { backgroundColor: cardColor ?? `rgba(255,255,255,${modalOpacity})` },
            ] : null,
        ] },
        react_1.default.createElement(react_native_1.View, { style: [styles.header, textBox && { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 12, backgroundColor: textBackdropColor }] },
            react_1.default.createElement(react_native_1.View, { style: styles.onlineBadge },
                react_1.default.createElement(react_native_1.View, { style: styles.onlineDot }),
                react_1.default.createElement(react_native_1.Text, { style: styles.onlineText }, "Online")),
            react_1.default.createElement(react_native_1.Text, { style: [styles.title, look?.text && { color: look.text }, headerTextColor && { color: headerTextColor }, textGlow] }, "You're logged in"),
            react_1.default.createElement(react_native_1.Text, { style: [styles.subtitle, look?.mutedText && { color: look.mutedText }, headerTextColor && { color: headerTextColor }, textGlow] },
                "Signed in as ",
                signedInLabel),
            user?.displayName && user?.email ? (react_1.default.createElement(react_native_1.Text, { style: [styles.subtitle, look?.mutedText && { color: look.mutedText }, headerTextColor && { color: headerTextColor }, textGlow] }, user.email)) : null),
        error && (react_1.default.createElement(react_native_1.View, { style: styles.errorContainer },
            react_1.default.createElement(react_native_1.Text, { style: styles.errorText }, error))),
        goToApp ? (react_1.default.createElement(AuthButton_1.AuthButton, { provider: "email", title: "Go to app", onPress: goToApp, disabled: localLoading })) : null,
        goToApp ? (react_1.default.createElement(react_native_1.Pressable, { onPress: handleSignOut, disabled: localLoading, accessibilityRole: "button", accessibilityLabel: "Log Out", style: [
                styles.secondaryButton,
                look?.radius != null && { borderRadius: look.radius },
                look?.border && { borderColor: look.border },
                look?.surface && { backgroundColor: look.surface },
                localLoading && { opacity: 0.6 },
            ] },
            react_1.default.createElement(react_native_1.Text, { style: [styles.secondaryButtonText, look?.text && { color: look.text }] }, "Log Out"))) : (react_1.default.createElement(AuthButton_1.AuthButton, { provider: "email", title: "Log Out", onPress: handleSignOut, loading: localLoading, disabled: localLoading })),
        react_1.default.createElement(react_native_1.Pressable, { onPress: handleSignOut, disabled: localLoading, style: [styles.toggleButton, compact && styles.toggleButtonCompact] },
            react_1.default.createElement(react_native_1.Text, { style: [styles.toggleText, look?.mutedText && { color: look.mutedText }, footerTextColor && { color: footerTextColor }, textBox, textGlow] }, "Not you? Log out to switch accounts"))));
    // Emergency sign-in: hidden until the background is tapped three times quickly (only when the app passes emergencyLogin).
    const [showEmergency, setShowEmergency] = (0, react_1.useState)(false);
    const onBackgroundTap = (0, EmergencyLogin_1.useTripleTap)(() => setShowEmergency(true));
    const tapCatcher = emergencyLogin && !showEmergency ? react_1.default.createElement(EmergencyLogin_1.BackgroundTapCatcher, { onPress: onBackgroundTap }) : null;
    const card = emergencyLogin && showEmergency
        ? react_1.default.createElement(EmergencyLogin_1.EmergencyLoginCard, { onSubmit: emergencyLogin, onCancel: () => setShowEmergency(false), look: look, cardColor: cardColor })
        : user ? loggedInContent : formContent;
    const screenContent = react_1.default.createElement(loginLook_1.LoginLookContext.Provider, { value: look ?? null }, card);
    if (background) {
        return (react_1.default.createElement(Container, { style: [styles.container, styles.containerCustomBg, fit], ...containerProps },
            background,
            tapCatcher,
            aboveCard,
            compact && !user && fillAboveCard ? react_1.default.createElement(react_native_1.View, { style: styles.fillSlot }, fillAboveCard) : null,
            screenContent));
    }
    if (vanta && react_native_1.Platform.OS === 'web') {
        return react_1.default.createElement(VantaBackground_1.VantaBackground, { vanta: vanta, backgroundImage: backgroundImage, inset: fitViewport },
            tapCatcher,
            screenContent);
    }
    const containerStyle = backgroundImage && react_native_1.Platform.OS === 'web'
        ? [styles.container, { backgroundImage: `url(${backgroundImage})`, backgroundSize: 'cover', backgroundPosition: 'center' }]
        : styles.container;
    return (react_1.default.createElement(Container, { style: containerStyle, ...containerProps },
        tapCatcher,
        screenContent));
};
exports.LoginScreen = LoginScreen;
const styles = react_native_1.StyleSheet.create({
    secondaryButton: {
        minHeight: 48,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(0,0,0,0.15)',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 16,
        marginTop: 12,
    },
    secondaryButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#111111',
    },
    devBox: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#f59e0b', backgroundColor: 'rgba(245,158,11,0.10)', borderRadius: 12, padding: 12, marginBottom: 12, gap: 8 },
    devTitle: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: '#b45309' },
    devRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    devBtn: { minHeight: 40, paddingHorizontal: 14, borderRadius: 10, backgroundColor: '#f59e0b', alignItems: 'center', justifyContent: 'center' },
    devBtnText: { fontSize: 14, fontWeight: '800', color: '#1f1300' },
    devNote: { fontSize: 12, fontWeight: '600', color: '#92400e' },
    container: {
        flex: 1,
        backgroundColor: theme_1.theme.colors.background,
        ...react_native_1.Platform.select({
            web: {
                minHeight: '100vh',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
                // Gutter so the card never touches the screen edge on phones.
                paddingHorizontal: 16,
                paddingVertical: 24,
            },
        }),
    },
    content: {
        ...react_native_1.Platform.select({
            web: {
                width: '100%',
                maxWidth: 400,
                padding: theme_1.theme.spacing.xl,
            },
            default: {
                flex: 1,
                justifyContent: 'center',
                paddingHorizontal: theme_1.theme.spacing.xl,
            },
        }),
    },
    contentNarrow: { padding: 24 },
    contentCard: {
        ...react_native_1.Platform.select({
            web: {
                borderRadius: 20,
                boxShadow: '0 8px 40px rgba(0,0,0,0.25)',
                backdropFilter: 'blur(8px)',
            },
        }),
    },
    containerCustomBg: {
        backgroundColor: 'transparent',
        ...react_native_1.Platform.select({
            web: { flexDirection: 'column', paddingVertical: 24, paddingHorizontal: 16 },
            default: { justifyContent: 'center' },
        }),
    },
    contentCardNative: {
        flex: 0,
        marginHorizontal: 20,
        paddingVertical: theme_1.theme.spacing.xl,
        borderRadius: 20,
    },
    contentCardWebCompact: {
        ...react_native_1.Platform.select({ web: { padding: 18, paddingTop: 16, paddingBottom: 14, flexShrink: 0 } }),
    },
    toggleButtonCompact: { marginTop: 10 },
    contentCardCompact: {
        marginHorizontal: 14,
        marginBottom: 20,
        paddingVertical: 10,
    },
    fillSlot: {
        flex: 1,
        minHeight: 0,
    },
    header: {
        marginBottom: theme_1.theme.spacing.xl,
        alignItems: 'center',
    },
    headerCompact: { marginBottom: theme_1.theme.spacing.sm },
    titleCompact: { fontSize: 22, lineHeight: 28, marginBottom: 2 },
    subtitleCompact: { fontSize: 13, lineHeight: 17 },
    dividerCompact: { marginVertical: 4 },
    inputCompact: { height: 44, marginBottom: 8 },
    onlineBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: 999,
        backgroundColor: '#f0fdf4',
        borderWidth: 1,
        borderColor: '#bbf7d0',
        marginBottom: theme_1.theme.spacing.md,
    },
    onlineDot: {
        width: 9,
        height: 9,
        borderRadius: 5,
        backgroundColor: '#22c55e',
    },
    onlineText: {
        fontSize: 12,
        fontWeight: '700',
        color: '#15803d',
        letterSpacing: 0.3,
    },
    title: {
        ...theme_1.theme.typography.h1,
        color: theme_1.theme.colors.text,
        marginBottom: theme_1.theme.spacing.sm,
        textAlign: 'center',
    },
    subtitle: {
        ...theme_1.theme.typography.body,
        color: theme_1.theme.colors.textSecondary,
        textAlign: 'center',
    },
    errorContainer: {
        backgroundColor: '#FFEBEE',
        padding: theme_1.theme.spacing.md,
        borderRadius: theme_1.theme.borderRadius.md,
        marginBottom: theme_1.theme.spacing.md,
        borderLeftWidth: 4,
        borderLeftColor: theme_1.theme.colors.error,
    },
    errorText: {
        color: theme_1.theme.colors.error,
        ...theme_1.theme.typography.bodySmall,
    },
    socialButtons: {
        marginBottom: theme_1.theme.spacing.md,
    },
    googleIcon: {
        fontSize: 20,
        fontWeight: '700',
        color: theme_1.theme.colors.primary,
    },
    facebookIcon: {
        fontSize: 20,
        fontWeight: '700',
        // white on the blue Facebook button (blue-on-blue was invisible)
        color: '#ffffff',
    },
    emailIcon: {
        fontSize: 18,
        color: theme_1.theme.colors.textLight,
    },
    appleIcon: {
        fontSize: 20,
        color: theme_1.theme.colors.textLight,
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: theme_1.theme.spacing.lg,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: theme_1.theme.colors.border,
    },
    dividerText: {
        marginHorizontal: theme_1.theme.spacing.md,
        color: theme_1.theme.colors.textSecondary,
        ...theme_1.theme.typography.bodySmall,
    },
    emailForm: {
        marginBottom: theme_1.theme.spacing.xl,
    },
    input: {
        height: 48,
        borderWidth: 1,
        borderColor: theme_1.theme.colors.border,
        borderRadius: theme_1.theme.borderRadius.md,
        paddingHorizontal: theme_1.theme.spacing.md,
        marginBottom: theme_1.theme.spacing.md,
        fontSize: theme_1.theme.typography.body.fontSize,
        color: theme_1.theme.colors.text,
        backgroundColor: theme_1.theme.colors.background,
        ...react_native_1.Platform.select({
            web: {
                outlineStyle: 'none',
            },
        }),
    },
    toggleButton: {
        marginTop: theme_1.theme.spacing.md,
        alignItems: 'center',
    },
    toggleText: {
        color: theme_1.theme.colors.primary,
        ...theme_1.theme.typography.bodySmall,
        ...react_native_1.Platform.select({
            web: {
                cursor: 'pointer',
            },
        }),
    },
});
