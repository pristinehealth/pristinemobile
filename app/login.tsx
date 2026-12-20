import { Alert } from "react-native";
import { useState } from "react";
import { useRouter } from "expo-router";
import Constants from 'expo-constants';
import { useAuth } from './_layout';
import AuthLayout, { AuthLink } from '../components/AuthLayout';
import Button from '../components/Button';
import Field from '../components/Field';

const API_BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'http://localhost:3000';

export default function LoginScreen() {
  const router = useRouter();
  const { signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const handleLogin = async () => {
    if (!email || !email.includes('@')) {
      Alert.alert("Invalid Email", "Please enter a valid email address.");
      return;
    }
    if (!password) {
      Alert.alert("Password Required", "Please enter your password.");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/mobile/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), password }),
      });

      const data = await res.json() as any;

      if (res.status === 403 && data.error === 'EMAIL_NOT_VERIFIED') {
        // Drop them into signup verification screen with email prefilled
        Alert.alert(
          "Email Not Verified",
          "Your account isn't verified yet. We'll send a new code to your email.",
          [{
            text: "Send Code",
            onPress: async () => {
              await fetch(`${API_BASE_URL}/api/mobile/auth/request-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: 'verification' }),
              });
              router.push(`/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}`);
            }
          }, { text: "Cancel", style: "cancel" }]
        );
        return;
      }

      if (!res.ok) {
        throw new Error(data.error || "Login failed. Please try again.");
      }

      await signIn(data.token, data.user);
    } catch (error: any) {
      Alert.alert("Login Failed", error.message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to your staff account.">
      <Field
        label="Email"
        icon="email-outline"
        placeholder="you@example.com"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        keyboardType="email-address"
        editable={!isLoading}
      />
      <Field
        label="Password"
        icon="lock-outline"
        placeholder="Your password"
        value={password}
        onChangeText={setPassword}
        secure
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
        editable={!isLoading}
      />
      <AuthLink label="Forgot password?" align="right" onPress={() => router.push('/forgot-password')} />

      <Button label="Sign in" onPress={handleLogin} loading={isLoading} />
      <AuthLink lead="New staff member?" label="Create account" onPress={() => router.push('/signup')} />
    </AuthLayout>
  );
}
