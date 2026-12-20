import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';
import { colors, radius, space, TOUCH, type as typeScale } from '../theme';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

type Props = Omit<TextInputProps, 'style'> & {
  label?: string;
  icon?: IconName;
  /** Adds a show/hide toggle and hides the text by default. */
  secure?: boolean;
  /** Red border and placeholder, for a field that must be filled in. */
  tone?: 'default' | 'danger';
  /** Height a multi-line field starts at. */
  minHeight?: number;
};

/** A text input with an optional label above it, a leading icon and a focus ring. */
export default function Field({ label, icon, secure = false, tone = 'default', minHeight, multiline, onFocus, onBlur, ...rest }: Props) {
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(secure);
  const danger = tone === 'danger';

  return (
    <View style={styles.wrap}>
      {label ? (
        <AppText variant="caption" color="textSecondary" style={styles.label}>
          {label}
        </AppText>
      ) : null}
      <View
        style={[
          styles.box,
          multiline && styles.boxMultiline,
          danger && { borderColor: colors.dangerBorder },
          focused && { borderColor: danger ? colors.danger : colors.brand, backgroundColor: colors.surface },
        ]}
      >
        {icon ? <MaterialCommunityIcons name={icon} size={20} color={focused ? colors.brand : colors.textMuted} /> : null}
        <TextInput
          {...rest}
          multiline={multiline}
          secureTextEntry={hidden}
          accessibilityLabel={rest.accessibilityLabel ?? label ?? rest.placeholder}
          placeholderTextColor={danger ? colors.dangerText : colors.textDisabled}
          keyboardAppearance="light"
          selectionColor={colors.brand}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[styles.input, multiline && styles.inputMultiline, multiline && minHeight ? { minHeight } : null]}
        />
        {secure ? (
          <Pressable
            onPress={() => setHidden((h) => !h)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
          >
            <MaterialCommunityIcons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={22} color={colors.textMuted} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontWeight: '600' },
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm + 2,
    minHeight: TOUCH + 4,
    paddingHorizontal: space.lg,
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  boxMultiline: { alignItems: 'flex-start', paddingVertical: space.md },
  input: { flex: 1, ...typeScale.body, lineHeight: undefined, color: colors.text, paddingVertical: 0 },
  inputMultiline: { minHeight: 72, textAlignVertical: 'top', lineHeight: 22 },
});
