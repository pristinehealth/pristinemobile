import { Pressable, StyleSheet, View } from 'react-native';
import AppText from './AppText';
import { colors, radius, shadow, space } from '../theme';

type Option<T extends string> = { key: T; label: string; count: number };

type Props<T extends string> = {
  options: Option<T>[];
  value: T;
  onChange: (key: T) => void;
};

/**
 * A row of equal tiles, each a filter with how many items it holds. One is
 * always selected; the selected tile is filled with the brand colour.
 */
export default function StatTabs<T extends string>({ options, value, onChange }: Props<T>) {
  return (
    <View style={styles.row} accessibilityRole="tablist">
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={`${option.label}, ${option.count}`}
            style={({ pressed }) => [styles.tile, selected ? styles.tileSelected : pressed && styles.tilePressed]}
          >
            <AppText variant="caption" color={selected ? 'onDark' : 'textSecondary'} numberOfLines={1}>
              {option.label}
            </AppText>
            <AppText variant="heading" color={selected ? 'onDark' : 'text'} style={styles.count}>
              {option.count}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.md },
  tile: {
    flex: 1,
    minHeight: 68,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: space.sm,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    ...shadow.card,
  },
  tileSelected: { backgroundColor: colors.brand, ...shadow.raised },
  tilePressed: { backgroundColor: colors.surfaceMuted },
  count: { fontSize: 21, lineHeight: 26 },
});
