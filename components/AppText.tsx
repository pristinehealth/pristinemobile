import { Text, type TextProps } from 'react-native';
import { colors, type as typeScale, type ColorName, type TypeVariant } from '../theme';

type Props = TextProps & {
  variant?: TypeVariant;
  color?: ColorName;
  align?: 'left' | 'center' | 'right';
};

/** Text in one of the app's type styles. Use this instead of a bare Text. */
export default function AppText({ variant = 'body', color = 'text', align, style, ...rest }: Props) {
  return (
    <Text
      {...rest}
      style={[typeScale[variant], { color: colors[color] }, align ? { textAlign: align } : null, style]}
    />
  );
}
