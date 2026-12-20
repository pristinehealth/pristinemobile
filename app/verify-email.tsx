import { Alert } from "react-native";
import { useState, useEffect, useRef } from "react";
import { useRouter, useLocalSearchParams } from "expo-router";
import Constants from 'expo-constants';
import { useAuth } from './_layout';
import AppText from '../components/AppText';
import AuthLayout, { AuthLink } from '../components/AuthLayout';
import Button from '../components/Button';
import CodeField from '../components/CodeField';

const API_BASE_URL = Constants.expoConfig?.extra?.API_BASE_URL || 'http://localhost:3000';

// Standalone verify-email screen — used when login detects EMAIL_NOT_VERIFIED
export default function VerifyEmailScreen() {
    const router = useRouter();
    const { signIn } = useAuth();
    const { email: emailParam } = useLocalSearchParams<{ email: string }>();

    const [email] = useState(emailParam || '');
    const [otpCode, setOtpCode] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(50); // already sent from login
    const cooldownRef = useRef<ReturnType<typeof setInterval> | null>(null);

    useEffect(() => {
        startCooldown();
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

    const handleVerify = async () => {
        if (!otpCode || otpCode.length !== 6) {
            Alert.alert("Invalid Code", "Please enter the 6-digit verification code.");
            return;
        }

        setIsLoading(true);
        try {
            const res = await fetch(`${API_BASE_URL}/api/mobile/auth/verify-email`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, code: otpCode.trim() }),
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
                body: JSON.stringify({ email, purpose: 'verification' }),
            });
            startCooldown();
            Alert.alert("Code Resent", "A new verification code has been sent to your email.");
        } catch {
            Alert.alert("Error", "Failed to resend code. Please try again.");
        }
    };

    return (
        <AuthLayout
            title="Verify your email"
            subtitle={
                <>
                    Enter the 6-digit code sent to{' '}
                    <AppText variant="bodyStrong">{email}</AppText>
                </>
            }
        >
            <CodeField value={otpCode} onChangeText={setOtpCode} editable={!isLoading} />
            <Button label="Verify & sign in" onPress={handleVerify} loading={isLoading} />
            <AuthLink
                label={resendCooldown > 0 ? `Resend code (${resendCooldown}s)` : 'Resend code'}
                onPress={handleResend}
                disabled={resendCooldown > 0}
            />
            <AuthLink label="Back to sign in" onPress={() => router.replace('/login')} />
        </AuthLayout>
    );
}
