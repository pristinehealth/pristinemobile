import { useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputInstance } from 'react-native';
import AppText from './AppText';
import { colors, radius, space } from '../theme';

type Props = {
  value: string;
  onChangeText: (value: string) => void;
  length?: number;
  editable?: boolean;
};

/**
 * A one-time-code input drawn as separate boxes. One real input sits behind
 * the boxes, so paste and the keyboard's code suggestion keep working.
 */
export default function CodeField({ value, onChangeText, length = 6, editable = true }: Props) {
  const input = useRef<TextInputInstance>(null);
  const [focused, setFocused] = useState(false);
  const cells = Array.from({ length }, (_, i) => value[i] ?? '');
  const active = Math.min(value.length, length - 1);

  return (
    <Pressable onPress={() => input.current?.focus()} accessibilityLabel={`${length}-digit code`} style={styles.row}>
      {cells.map((char, i) => (
        <View key={i} style={[styles.cell, char ? styles.cellFilled : null, focused && i === active ? styles.cellActive : null]}>
          <AppText variant="title">{char}</AppText>
        </View>
      ))}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(text) => onChangeText(text.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        keyboardAppearance="light"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        maxLength={length}
        editable={editable}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        caretHidden
        style={styles.hidden}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.sm },
  cell: {
    flex: 1,
    height: 58,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  cellFilled: { borderColor: colors.borderStrong },
  cellActive: { borderColor: colors.brand },
  // Covers the boxes so a tap anywhere focuses it, but stays invisible.
  hidden: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: 0.01, color: 'transparent' },
});
