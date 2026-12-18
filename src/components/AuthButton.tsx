import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  View,
  Platform,
} from 'react-native';
import { theme } from '../theme';
import { lookButton, useLoginLook } from './loginLook';

interface AuthButtonProps {
  onPress: () => void;
  title: string;
  provider: 'google' | 'apple' | 'facebook' | 'email' | 'phone';
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  /** Shorter button with tighter spacing — for space-constrained layouts. */
  compact?: boolean;
  /** Show only the icon (title becomes the accessibility label) — for a row of providers. */
  iconOnly?: boolean;
}

export const AuthButton: React.FC<AuthButtonProps> = ({
  onPress,
  title,
  provider,
  loading = false,
  disabled = false,
  icon,
  compact = false,
  iconOnly = false,
}) => {
  const look = lookButton(useLoginLook(), provider);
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

  return (
    <TouchableOpacity
      style={buttonStyle}
      onPress={onPress}
      disabled={disabled || loading}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      {loading ? (
        <ActivityIndicator
          color={provider === 'google' ? theme.colors.text : theme.colors.textLight}
        />
      ) : (
        <View style={[styles.buttonContent, look.lineUp && styles.buttonContentFull]}>
          {icon && (
            <View style={[styles.iconBox, !iconOnly && (look.lineUp ? styles.iconColumn : styles.iconContainer)]}>
              {React.isValidElement<{ style?: unknown }>(icon)
                ? React.cloneElement(icon, { style: [icon.props.style, styles.iconGlyph, look.icon ? { color: look.icon } : null] })
                : icon}
            </View>
          )}
          {!iconOnly && <Text style={textStyle}>{title}</Text>}
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    height: 48,
    borderRadius: theme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: theme.spacing.sm,
    ...Platform.select({
      web: {
        cursor: 'pointer',
        transition: 'all 0.2s ease',
      } as any,
      default: theme.shadows.small,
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
    marginRight: theme.spacing.sm,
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
  } as any,
  // With a look: the marks line up in one column at the button's left edge; the titles stay centred.
  iconColumn: {
    position: 'absolute',
    left: 18,
    top: '50%',
    marginTop: -11,
  },
  googleButton: {
    backgroundColor: theme.colors.background,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...Platform.select({
      web: {
        ':hover': {
          backgroundColor: theme.colors.surfaceHover,
        },
      } as any,
    }),
  },
  appleButton: {
    backgroundColor: theme.colors.apple,
  },
  facebookButton: {
    backgroundColor: '#1877F2',
  },
  emailButton: {
    backgroundColor: theme.colors.primary,
    ...Platform.select({
      web: {
        ':hover': {
          backgroundColor: theme.colors.primaryDark,
        },
      } as any,
    }),
  },
  phoneButton: {
    backgroundColor: theme.colors.primary,
    ...Platform.select({
      web: {
        ':hover': {
          backgroundColor: theme.colors.primaryDark,
        },
      } as any,
    }),
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: theme.typography.button.fontSize,
    fontWeight: theme.typography.button.fontWeight,
  },
  googleText: {
    color: theme.colors.text,
  },
  appleText: {
    color: theme.colors.textLight,
  },
  facebookText: {
    color: theme.colors.textLight,
  },
  emailText: {
    color: theme.colors.textLight,
  },
  phoneText: {
    color: theme.colors.textLight,
  },
});
