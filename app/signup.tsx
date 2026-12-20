import { Alert, StyleSheet, View } from "react-native";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "expo-router";
import Constants from 'expo-constants';
import { useAuth } from './_layout';
import AuthLayout, { AuthLink } from '../components/AuthLayout';
import Button from '../components/Button';
import CodeField from '../components/CodeField';
import Field from '../components/Field';
import { space } from '../theme';

const API_BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'http://localhost:3000';

type Step = 'FORM' | 'VERIFY';

export default function SignupScreen() {
    const router = useRouter();
    const { signIn } = useAuth();

    const [step, setStep] = useState<Step>('FORM');
    const [isLoading, setIsLoading] = useState(false);

    // Form fields
    const [firstname, setFirstname] = useState("");
    const [lastname, setLastname] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");

    // OTP step
    const [otpCode, setOtpCode] = useState("");
    const [resendCooldown, setResendCooldown] = useState(0);
    const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        return () => { if (cooldownRef.current) clearInterval(cooldownRef.current); };
    }, []);

    const startCooldown = () => {
        setResendCooldown(60);
        cooldownRef.current = setInterval(() => {
            setResendCooldown(prev => {
                if (prev <= 1) { clearInterval(cooldownRef.current!); return 0; }
                return prev - 1;
            });
        }, 1000);
    };

    const handleSignup = async () => {
        if (!firstname.trim() || !lastname.trim()) {
            Alert.alert("Required", "Please enter your first and last name.");
            return;
        }
        if (!email || !email.includes('@')) {
            Alert.alert("Invalid Email", "Please enter a valid email address.");
            return;
        }
        if (password.length < 8) {
            Alert.alert("Weak Password", "Password must be at least 8 characters.");
            return;
        }
        if (password !== confirmPassword) {
            Alert.alert("Passwords Don't Match", "Please make sure both passwords match.");
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/mobile/auth/signup`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    password,
                    firstname: firstname.trim(),
                    lastname: lastname.trim()
                }),
            });

            const data = await res.json() as any;
            if (!res.ok) throw new Error(data.error || "Signup failed.");

            startCooldown();
            setStep('VERIFY');
        } catch (error: any) {
            Alert.alert("Signup Failed", error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerify = async () => {
        if (!otpCode || otpCode.length !== 6) {
            Alert.alert("Invalid Code", "Please enter the 6-digit code from your email.");
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/mobile/auth/verify-email`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim().toLowerCase(), code: otpCode.trim() }),
            });

            const data = await res.json() as any;
            if (!res.ok) throw new Error(data.error || "Verification failed.");

            await signIn(data.token, data.user);
        } catch (error: any) {
            Alert.alert("Verification Failed", error.message);
        } finally {
            setIsLoading(false);
        }
    };

    const handleResend = async () => {
        if (resendCooldown > 0) return;
        try {
            await fetch(`${API_BASE_URL}/api/mobile/auth/request-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: 'verification' }),
            });
            startCooldown();
            Alert.alert("Code Resent", "A new verification code has been sent to your email.");
        } catch {
            Alert.alert("Error", "Failed to resend code. Please try again.");
        }
    };

    if (step === 'VERIFY') {
        return (
            <AuthLayout title="Verify your email" subtitle={`We sent a 6-digit code to ${email}`}>
                <CodeField value={otpCode} onChangeText={setOtpCode} editable={!isLoading} />
                <Button label="Verify & activate account" onPress={handleVerify} loading={isLoading} />
                <AuthLink
                    label={resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                    onPress={handleResend}
                    disabled={resendCooldown > 0}
                />
                <AuthLink label="Back to form" onPress={() => setStep('FORM')} />
            </AuthLayout>
        );
    }

    return (
        <AuthLayout title="Create your account" subtitle="Your email must be registered in the system by an administrator.">
            {/* First / Last Name row */}
            <View style={styles.names}>
                <View style={styles.name}>
                    <Field
                        label="First name"
                        placeholder="First name"
                        value={firstname}
                        onChangeText={setFirstname}
                        autoComplete="given-name"
                        textContentType="givenName"
                        editable={!isLoading}
                    />
                </View>
                <View style={styles.name}>
                    <Field
                        label="Last name"
                        placeholder="Last name"
                        value={lastname}
                        onChangeText={setLastname}
                        autoComplete="family-name"
                        textContentType="familyName"
                        editable={!isLoading}
                    />
                </View>
            </View>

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
                placeholder="At least 8 characters"
                value={password}
                onChangeText={setPassword}
                secure
                autoCapitalize="none"
                textContentType="newPassword"
                editable={!isLoading}
            />
            <Field
                label="Confirm password"
                icon="lock-check-outline"
                placeholder="Repeat your password"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                secure
                autoCapitalize="none"
                textContentType="newPassword"
                editable={!isLoading}
            />

            <Button label="Create account" onPress={handleSignup} loading={isLoading} />
            <AuthLink lead="Already have an account?" label="Sign in" onPress={() => router.back()} />
        </AuthLayout>
    );
}

const styles = StyleSheet.create({
    names: { flexDirection: 'row', gap: space.md },
    name: { flex: 1 },
});
