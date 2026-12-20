import { Alert } from "react-native";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "expo-router";
import Constants from 'expo-constants';
import AuthLayout, { AuthLink } from '../components/AuthLayout';
import Button from '../components/Button';
import CodeField from '../components/CodeField';
import Field from '../components/Field';

const API_BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'http://localhost:3000';

type Step = 'EMAIL' | 'OTP' | 'NEW_PASSWORD';

export default function ForgotPasswordScreen() {
    const router = useRouter();

    const [step, setStep] = useState<Step>('EMAIL');
    const [isLoading, setIsLoading] = useState(false);

    const [email, setEmail] = useState("");
    const [otpCode, setOtpCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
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

    const handleRequestReset = async () => {
        if (!email || !email.includes('@')) {
            Alert.alert("Invalid Email", "Please enter a valid email address.");
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/mobile/auth/request-otp`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: 'reset' }),
            });
            const data = await res.json() as any;

            if (!res.ok) {
                Alert.alert("Error", data.error || "Failed to send reset code. Please try again.");
                return;
            }

            startCooldown();
            setStep('OTP');
        } catch {
            Alert.alert("Error", "Failed to connect to the server. Please check your network connection.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleVerifyOtp = () => {
        if (!otpCode || otpCode.length !== 6) {
            Alert.alert("Invalid Code", "Please enter the 6-digit code from your email.");
            return;
        }
        setStep('NEW_PASSWORD');
    };

    const handleResetPassword = async () => {
        if (newPassword.length < 8) {
            Alert.alert("Weak Password", "Password must be at least 8 characters.");
            return;
        }
        if (newPassword !== confirmPassword) {
            Alert.alert("Passwords Don't Match", "Please make sure both passwords match.");
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/mobile/auth/reset-password`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email.trim().toLowerCase(),
                    code: otpCode.trim(),
                    newPassword
                }),
            });

            const data = await res.json() as any;
            if (!res.ok) throw new Error(data.error || "Password reset failed.");

            Alert.alert("Password Reset", "Your password has been updated. You can now log in.", [
                { text: "Log In", onPress: () => router.replace('/login') }
            ]);
        } catch (error: any) {
            Alert.alert("Reset Failed", error.message);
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
                body: JSON.stringify({ email: email.trim().toLowerCase(), purpose: 'reset' }),
            });
            startCooldown();
            Alert.alert("Code Resent", "A new reset code has been sent to your email.");
        } catch {
            Alert.alert("Error", "Failed to resend code.");
        }
    };

    const stepTitles: Record<Step, string> = {
        EMAIL: 'Reset your password',
        OTP: 'Enter reset code',
        NEW_PASSWORD: 'Set new password'
    };

    const stepSubtitles: Record<Step, string> = {
        EMAIL: 'Enter your staff email. We\'ll send you a reset code.',
        OTP: `We sent a 6-digit code to ${email}`,
        NEW_PASSWORD: 'Choose a strong new password.'
    };

    return (
        <AuthLayout title={stepTitles[step]} subtitle={stepSubtitles[step]}>
            {/* Step: EMAIL */}
            {step === 'EMAIL' && (
                <>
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
                    <Button label="Send reset code" onPress={handleRequestReset} loading={isLoading} />
                    <AuthLink label="Back to sign in" onPress={() => router.back()} />
                </>
            )}

            {/* Step: OTP */}
            {step === 'OTP' && (
                <>
                    <CodeField value={otpCode} onChangeText={setOtpCode} />
                    <Button label="Continue" onPress={handleVerifyOtp} />
                    <AuthLink
                        label={resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                        onPress={handleResend}
                        disabled={resendCooldown > 0}
                    />
                    <AuthLink lead="Wrong email?" label="Go back" onPress={() => setStep('EMAIL')} />
                </>
            )}

            {/* Step: NEW_PASSWORD */}
            {step === 'NEW_PASSWORD' && (
                <>
                    <Field
                        label="New password"
                        icon="lock-outline"
                        placeholder="At least 8 characters"
                        value={newPassword}
                        onChangeText={setNewPassword}
                        secure
                        autoCapitalize="none"
                        textContentType="newPassword"
                        editable={!isLoading}
                    />
                    <Field
                        label="Confirm new password"
                        icon="lock-check-outline"
                        placeholder="Repeat your new password"
                        value={confirmPassword}
                        onChangeText={setConfirmPassword}
                        secure
                        autoCapitalize="none"
                        textContentType="newPassword"
                        editable={!isLoading}
                    />
                    <Button label="Save new password" onPress={handleResetPassword} loading={isLoading} />
                    <AuthLink label="Back" onPress={() => setStep('OTP')} />
                </>
            )}
        </AuthLayout>
    );
}
