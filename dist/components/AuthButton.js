"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthButton = void 0;
const react_1 = __importDefault(require("react"));
const react_native_1 = require("react-native");
const theme_1 = require("../theme");
const loginLook_1 = require("./loginLook");
const AuthButton = ({ onPress, title, provider, loading = false, disabled = false, icon, compact = false, iconOnly = false, }) => {
    const look = (0, loginLook_1.lookButton)((0, loginLook_1.useLoginLook)(), provider);
    const buttonStyle = [
        styles.button,
        compact && styles.buttonCompact,
        iconOnly && styles.buttonIconOnly,
        provider === 'google' && styles.googleButton,
        provider === 'apple' && styles.appleButton,
        provider === 'facebook' && styles.facebookButton,
        provider === 'email' && styles.emailButton,
        provider === 'phone' && styles.phoneButton,
        ...look.button,
        disabled && styles.buttonDisabled,
    ];
    const textStyle = [
        styles.buttonText,
        provider === 'google' && styles.googleText,
        provider === 'apple' && styles.appleText,
        provider === 'facebook' && styles.facebookText,
        provider === 'email' && styles.emailText,
        provider === 'phone' && styles.phoneText,
        ...look.text,
    ];
    return (react_1.default.createElement(react_native_1.TouchableOpacity, { style: buttonStyle, onPress: onPress, disabled: disabled || loading, activeOpacity: 0.8, accessibilityRole: "button", accessibilityLabel: title }, loading ? (react_1.default.createElement(react_native_1.ActivityIndicator, { color: provider === 'google' ? theme_1.theme.colors.text : theme_1.theme.colors.textLight })) : (react_1.default.createElement(react_native_1.View, { style: [styles.buttonContent, look.lineUp && styles.buttonContentFull] },
        icon && (react_1.default.createElement(react_native_1.View, { style: [styles.iconBox, !iconOnly && (look.lineUp ? styles.iconColumn : styles.iconContainer)] }, react_1.default.isValidElement(icon)
            ? react_1.default.cloneElement(icon, { style: [icon.props.style, styles.iconGlyph, look.icon ? { color: look.icon } : null] })
            : icon)),
        !iconOnly && react_1.default.createElement(react_native_1.Text, { style: textStyle }, title)))));
};
exports.AuthButton = AuthButton;
const styles = react_native_1.StyleSheet.create({
    button: {
        height: 48,
        borderRadius: theme_1.theme.borderRadius.md,
        justifyContent: 'center',
        alignItems: 'center',
        marginVertical: theme_1.theme.spacing.sm,
        ...react_native_1.Platform.select({
            web: {
                cursor: 'pointer',
                transition: 'all 0.2s ease',
            },
            default: theme_1.theme.shadows.small,
        }),
    },
    buttonCompact: {
        height: 42,
        marginVertical: 4,
    },
    buttonIconOnly: {
        flex: 1,
        marginHorizontal: 4,
    },
    buttonContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
    },
    buttonContentFull: {
        alignSelf: 'stretch',
        paddingHorizontal: 48,
    },
    iconContainer: {
        marginRight: theme_1.theme.spacing.sm,
    },
    // Every mark sits in the same square, centred on the button's text line, whatever its glyph's own metrics.
    iconBox: {
        width: 22,
        height: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    iconGlyph: {
        lineHeight: 22,
        textAlign: 'center',
        includeFontPadding: false,
        textAlignVertical: 'center',
    },
    // With a look: the marks line up in one column at the button's left edge; the titles stay centred.
    iconColumn: {
        position: 'absolute',
        left: 18,
        top: '50%',
        marginTop: -11,
    },
    googleButton: {
        backgroundColor: theme_1.theme.colors.background,
        borderWidth: 1,
        borderColor: theme_1.theme.colors.border,
        ...react_native_1.Platform.select({
            web: {
                ':hover': {
                    backgroundColor: theme_1.theme.colors.surfaceHover,
                },
            },
        }),
    },
    appleButton: {
        backgroundColor: theme_1.theme.colors.apple,
    },
    facebookButton: {
        backgroundColor: '#1877F2',
    },
    emailButton: {
        backgroundColor: theme_1.theme.colors.primary,
        ...react_native_1.Platform.select({
            web: {
                ':hover': {
                    backgroundColor: theme_1.theme.colors.primaryDark,
                },
            },
        }),
    },
    phoneButton: {
        backgroundColor: theme_1.theme.colors.primary,
        ...react_native_1.Platform.select({
            web: {
                ':hover': {
                    backgroundColor: theme_1.theme.colors.primaryDark,
                },
            },
        }),
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonText: {
        fontSize: theme_1.theme.typography.button.fontSize,
        fontWeight: theme_1.theme.typography.button.fontWeight,
    },
    googleText: {
        color: theme_1.theme.colors.text,
    },
    appleText: {
        color: theme_1.theme.colors.textLight,
    },
    facebookText: {
        color: theme_1.theme.colors.textLight,
    },
    emailText: {
        color: theme_1.theme.colors.textLight,
    },
    phoneText: {
        color: theme_1.theme.colors.textLight,
    },
});
