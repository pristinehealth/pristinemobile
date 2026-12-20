import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import AppText from './AppText';
import { colors, space, TOUCH } from '../theme';

type Props = {
  title: string;
  subtitle?: ReactNode;
  children: ReactNode;
};

/** The shared frame of the sign-in, sign-up and password screens: logo, heading, then the form. */
export default function AuthLayout({ title, subtitle, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={styles.screen} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <StatusBar style="dark" />
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop: insets.top + space.xxxl, paddingBottom: insets.bottom + space.xxl }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Image source={require('../assets/images/logo.png')} style={styles.logo} accessibilityLabel="Pristine Health Staffing" />
        <View style={styles.heading}>
          <AppText variant="display" accessibilityRole="header">
            {title}
          </AppText>
          {subtitle ? (
            <AppText variant="body" color="textMuted">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <View style={styles.form}>{children}</View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** A text link under a form, optionally after a plain-text lead-in ("New here? Create account"). */
export function AuthLink({ lead, label, onPress, disabled = false, align = 'center' }: { lead?: string; label: string; onPress: () => void; disabled?: boolean; align?: 'center' | 'right' }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="link"
      accessibilityState={{ disabled }}
      hitSlop={6}
      style={({ pressed }) => [styles.link, align === 'right' && styles.linkRight, pressed && styles.linkPressed]}
    >
      <AppText variant="callout" color="textMuted">
        {lead ? `${lead} ` : ''}
        <AppText variant="calloutStrong" color={disabled ? 'textDisabled' : 'brand'}>
          {label}
        </AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.surface },
  content: { flexGrow: 1, paddingHorizontal: space.xxl },
  logo: { width: 150, height: 75, resizeMode: 'contain', alignSelf: 'flex-start', marginBottom: space.xxl },
  heading: { gap: space.sm, marginBottom: space.xxl },
  form: { gap: space.lg },
  link: { minHeight: TOUCH - 8, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
  linkRight: { alignSelf: 'flex-end' },
  linkPressed: { opacity: 0.6 },
});
