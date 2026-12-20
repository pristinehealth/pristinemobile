import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type { ReactNode } from 'react';
import { colors, radius, shadow, space } from '../theme';

type Props = {
  children: ReactNode;
  onPress?: () => void;
  /** Inner padding; pass 0 for cards that hold full-width rows. */
  padding?: number;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
};

/** A white surface with the app's corner radius, hairline border and soft shadow. */
export default function Card({ children, onPress, padding = space.lg, style, accessibilityLabel }: Props) {
  if (!onPress) {
    return <View style={[styles.card, { padding }, style]}>{children}</View>;
  }
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [styles.card, { padding }, pressed && styles.pressed, style]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    ...shadow.card,
  },
  pressed: { backgroundColor: colors.surfaceMuted, transform: [{ scale: 0.99 }] },
});
