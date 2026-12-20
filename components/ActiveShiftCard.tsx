import { useEffect } from 'react';
import { Animated, Pressable, StyleSheet, useAnimatedValue, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';
import LiveTimer from './LiveTimer';
import { colors, radius, shadow, space } from '../theme';
import { shiftPlace } from '../lib/format';
import { useReducedMotion } from '../lib/useReducedMotion';

/** A green dot that slowly pulses to show the timer is live. */
function LiveDot() {
  const opacity = useAnimatedValue(1);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, { toValue: 0.3, duration: 800, useNativeDriver: true }),
        Animated.timing(opacity, { toValue: 1, duration: 800, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [opacity, reducedMotion]);

  return (
    <View style={styles.dotHalo}>
      <Animated.View style={[styles.dot, { opacity }]} />
    </View>
  );
}

type Props = {
  task: any;
  /** Unix seconds when the open timesheet started, or null if unknown. */
  startTimeUnix: number | null;
  onPress: () => void;
};

/** The running shift, shown above the list with its live timer. Tapping it opens the shift. */
export default function ActiveShiftCard({ task, startTimeUnix, onPress }: Props) {
  const place = shiftPlace(task);
  const where = [task.project_data?.name, place].filter(Boolean).join('  ·  ');

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Shift in progress: ${task.name}. Open to end the shift.`}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.status}>
        <LiveDot />
        <AppText variant="overline" style={styles.statusText}>
          Shift in progress
        </AppText>
      </View>

      {startTimeUnix ? (
        <LiveTimer startTimeUnix={startTimeUnix} size="large" showIcon={false} />
      ) : (
        <AppText variant="display" color="onDarkMuted">
          --:--
        </AppText>
      )}

      <View style={styles.details}>
        <AppText variant="subheading" color="onDark" numberOfLines={1}>
          {task.name}
        </AppText>
        {where ? (
          <AppText variant="callout" color="onDarkMuted" numberOfLines={1}>
            {where}
          </AppText>
        ) : null}
      </View>

      <View style={styles.action}>
        <AppText variant="calloutStrong" color="onDark">
          Open shift to end it
        </AppText>
        <MaterialCommunityIcons name="arrow-right" size={18} color={colors.onDark} />
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.night,
    borderRadius: radius.lg,
    padding: space.xl,
    marginBottom: space.lg,
    borderWidth: 1,
    borderColor: colors.nightBorder,
    ...shadow.raised,
  },
  pressed: { backgroundColor: colors.nightRaised, transform: [{ scale: 0.99 }] },
  status: { flexDirection: 'row', alignItems: 'center', gap: space.sm, marginBottom: space.sm },
  statusText: { color: colors.successBright },
  dotHalo: {
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(50, 213, 131, 0.2)',
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.successBright },
  details: { marginTop: space.sm, gap: 2 },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    marginTop: space.lg,
    minHeight: 46,
    borderRadius: radius.md,
    backgroundColor: colors.nightRaised,
    borderWidth: 1,
    borderColor: colors.nightBorder,
  },
});
