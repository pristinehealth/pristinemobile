import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';
import { colors, radius, space, type ColorName } from '../theme';

export type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';
type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

export const tones: Record<Tone, { bg: string; fg: ColorName; border: string }> = {
  neutral: { bg: colors.surfaceMuted, fg: 'textSecondary', border: colors.border },
  brand: { bg: colors.brandSoft, fg: 'brand', border: colors.brandBorder },
  success: { bg: colors.successSoft, fg: 'success', border: colors.successBorder },
  warning: { bg: colors.warningSoft, fg: 'warningText', border: colors.warningBorder },
  danger: { bg: colors.dangerSoft, fg: 'dangerText', border: colors.dangerBorder },
};

type Props = { label: string; tone?: Tone; icon?: IconName; dot?: boolean };

/** A small rounded label for a status. The label always carries the meaning; colour only supports it. */
export default function Pill({ label, tone = 'neutral', icon, dot }: Props) {
  const t = tones[tone];
  return (
    <View style={[styles.pill, { backgroundColor: t.bg }]}>
      {dot ? <View style={[styles.dot, { backgroundColor: colors[t.fg] }]} /> : null}
      {icon ? <MaterialCommunityIcons name={icon} size={14} color={colors[t.fg]} /> : null}
      <AppText variant="caption" color={t.fg} style={styles.label} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 5,
    paddingHorizontal: space.sm + 2,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
  dot: { width: 6, height: 6, borderRadius: 3 },
  label: { fontWeight: '600' },
});
