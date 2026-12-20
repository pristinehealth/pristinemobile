import { useEffect } from 'react';
import { ActivityIndicator, Animated, StyleSheet, useAnimatedValue, View, type StyleProp, type ViewStyle } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import AppText from './AppText';
import { tones, type Tone } from './Pill';
import { colors, radius, space } from '../theme';
import { useReducedMotion } from '../lib/useReducedMotion';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** Full-area spinner for a screen that is loading. */
export function LoadingView() {
  return (
    <View style={styles.center} accessibilityLabel="Loading">
      <ActivityIndicator size="large" color={colors.brand} />
    </View>
  );
}

/** A grey placeholder block that gently pulses while content loads. */
export function Skeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  const opacity = useAnimatedValue(1);
  const reducedMotion = useReducedMotion();
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.45, duration: 700, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);
  return <Animated.View style={[styles.skeleton, { opacity }, style]} />;
}

/** What a list or screen shows when there is nothing in it. */
export function EmptyState({ icon, title, message, action }: { icon: IconName; title: string; message: string; action?: ReactNode }) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <MaterialCommunityIcons name={icon} size={30} color={colors.brand} />
      </View>
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      <AppText variant="callout" color="textMuted" align="center" style={styles.emptyMessage}>
        {message}
      </AppText>
      {action}
    </View>
  );
}

/** An inline banner that explains a state, e.g. why a button is off. */
export function Notice({ tone = 'brand', icon, children }: { tone?: Tone; icon: IconName; children: ReactNode }) {
  const t = tones[tone];
  return (
    <View style={[styles.notice, { backgroundColor: t.bg, borderColor: t.border }]}>
      <MaterialCommunityIcons name={icon} size={20} color={colors[t.fg]} />
      <AppText variant="calloutStrong" color={t.fg} style={styles.noticeText}>
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  skeleton: { backgroundColor: colors.border, borderRadius: radius.sm },
  empty: { alignItems: 'center', paddingVertical: space.huge + space.xl, paddingHorizontal: space.xxxl, gap: space.sm },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandSoft,
    marginBottom: space.sm,
  },
  emptyMessage: { marginBottom: space.md },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  noticeText: { flex: 1 },
});
