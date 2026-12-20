import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { colors, type ColorName } from '../theme';

interface LiveTimerProps {
  /** The unix timestamp in seconds when the timer started. */
  startTimeUnix: number;
  /** 'inline' sits inside a button; 'large' is the headline of the running-shift card. */
  size?: 'inline' | 'large';
  color?: ColorName;
  showIcon?: boolean;
}

const pad = (num: number) => num.toString().padStart(2, '0');

function formatElapsed(totalSeconds: number) {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** Time elapsed since a shift started, updated every second. */
export default function LiveTimer({ startTimeUnix, size = 'inline', color = 'onDark', showIcon = true }: LiveTimerProps) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const intervalId = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(intervalId);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor(now / 1000) - startTimeUnix);

  return (
    <View style={styles.container} accessibilityRole="timer">
      {showIcon ? <MaterialCommunityIcons name="clock-outline" size={size === 'large' ? 22 : 18} color={colors[color]} /> : null}
      <Text style={[size === 'large' ? styles.large : styles.inline, { color: colors[color] }]}>{formatElapsed(elapsedSeconds)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  // Tabular figures keep the digits from shifting sideways as they change.
  inline: { fontSize: 16, lineHeight: 24, fontWeight: '700', fontVariant: ['tabular-nums'] },
  large: { fontSize: 44, lineHeight: 50, fontWeight: '700', letterSpacing: -1, fontVariant: ['tabular-nums'] },
});
