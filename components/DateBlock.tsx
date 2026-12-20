import { StyleSheet, View } from 'react-native';
import AppText from './AppText';
import { colors, radius, type ColorName } from '../theme';

type Props = {
  date: Date | null;
  /** 'today' is filled with the brand colour; 'late' is tinted red; 'done' is grey. */
  emphasis?: 'none' | 'today' | 'late' | 'done';
};

const looks: Record<NonNullable<Props['emphasis']>, { bg: string; top: ColorName; day: ColorName }> = {
  none: { bg: colors.brandSoft, top: 'brand', day: 'brand' },
  today: { bg: colors.brand, top: 'onDark', day: 'onDark' },
  late: { bg: colors.dangerSoft, top: 'dangerText', day: 'dangerText' },
  done: { bg: colors.surfaceMuted, top: 'textMuted', day: 'textSecondary' },
};

/** A small calendar tile: weekday above the day of the month. */
export default function DateBlock({ date, emphasis = 'none' }: Props) {
  const look = looks[emphasis];
  return (
    <View style={[styles.block, { backgroundColor: look.bg }]}>
      <AppText variant="overline" color={look.top} style={styles.weekday}>
        {date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : '—'}
      </AppText>
      <AppText variant="heading" color={look.day} style={styles.day}>
        {date ? date.getDate() : '—'}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  block: { width: 56, height: 62, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  weekday: { fontSize: 11, lineHeight: 14 },
  day: { fontSize: 24, lineHeight: 28, fontWeight: '800' },
});
