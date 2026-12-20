import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import AppText from './AppText';
import { colors, radius, space, type ColorName } from '../theme';

type Variant = 'primary' | 'success' | 'danger' | 'secondary' | 'ghost' | 'dangerGhost';
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  size?: 'lg' | 'md';
  icon?: IconName;
  /** Shown after the label, e.g. a running timer. */
  trailing?: ReactNode;
  loading?: boolean;
  /** Replaces the label while loading. */
  loadingLabel?: string;
  disabled?: boolean;
  /** Looks unavailable but can still be pressed, so the press can explain why. */
  dimmed?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
};

const fills: Record<Variant, { bg: string; pressed: string; fg: ColorName; border?: string }> = {
  primary: { bg: colors.brand, pressed: colors.brandPressed, fg: 'onDark' },
  success: { bg: colors.success, pressed: colors.successPressed, fg: 'onDark' },
  danger: { bg: colors.danger, pressed: colors.dangerPressed, fg: 'onDark' },
  secondary: { bg: colors.brandSoft, pressed: colors.brandBorder, fg: 'brand' },
  ghost: { bg: 'transparent', pressed: colors.surfaceMuted, fg: 'textSecondary' },
  dangerGhost: { bg: 'transparent', pressed: colors.dangerSoft, fg: 'dangerText' },
};

export default function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'lg',
  icon,
  trailing,
  loading = false,
  loadingLabel,
  disabled = false,
  dimmed = false,
  style,
  accessibilityHint,
}: Props) {
  const fill = fills[variant];
  const inactive = disabled || loading;
  const solid = variant === 'primary' || variant === 'success' || variant === 'danger';
  // A disabled solid button goes grey so it cannot be mistaken for the live action.
  const greyed = (disabled || dimmed) && !loading && solid;
  const fg: ColorName = greyed ? 'textSecondary' : disabled && !loading ? 'textDisabled' : fill.fg;

  return (
    <Pressable
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: inactive, busy: loading }}
      style={({ pressed }) => [
        styles.base,
        size === 'lg' ? styles.lg : styles.md,
        { backgroundColor: greyed ? (pressed ? colors.borderStrong : colors.border) : pressed ? fill.pressed : fill.bg },
        pressed && styles.pressed,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={colors[fill.fg]} />
      ) : icon ? (
        <MaterialCommunityIcons name={icon} size={size === 'lg' ? 22 : 20} color={colors[fg]} />
      ) : null}
      {loading && !loadingLabel ? null : (
        <AppText variant={size === 'lg' ? 'bodyStrong' : 'calloutStrong'} color={fg} numberOfLines={1}>
          {loading && loadingLabel ? loadingLabel : label}
        </AppText>
      )}
      {!loading && trailing ? <View>{trailing}</View> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    borderRadius: radius.md,
    paddingHorizontal: space.xl,
  },
  lg: { minHeight: 54 },
  md: { minHeight: 46 },
  pressed: { transform: [{ scale: 0.985 }] },
});
