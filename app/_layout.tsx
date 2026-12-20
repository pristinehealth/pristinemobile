import { Stack, useRouter, useSegments } from "expo-router";
import { useEffect, useState, createContext, useContext } from "react";
import * as SecureStore from 'expo-secure-store';
import { View, ActivityIndicator, Alert, Image, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { disconnectSocket, joinStaffRoom } from '../lib/socket';
import { onSessionExpired } from '../lib/auth-events';
import AppText from '../components/AppText';
import { StackHeader } from '../components/Layout';
import { colors, space } from '../theme';

// 1. Create a simple Auth Context
type AuthContextType = {
  token: string | null;
  user: any | null;
  signIn: (token: string, user: any) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType | null>(null);

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

// 2. Auth Provider Component
function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<any | null>(null);
  const [isReady, setIsReady] = useState(false);
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    async function loadToken() {
      try {
        const storedToken = await SecureStore.getItemAsync("auth_token");
        const storedUser = await SecureStore.getItemAsync("user_data");
        if (storedToken) {
          setToken(storedToken);
          if (storedUser) setUser(JSON.parse(storedUser));
        }
      } catch (e) {
        console.error("Failed to load token", e);
      } finally {
        setIsReady(true);
      }
    }
    loadToken();
  }, []);

  // Register session-expiry handler so any auth failure (socket or 401)
  // automatically signs the user out without them having to do it manually.
  useEffect(() => {
    onSessionExpired(async () => {
      await SecureStore.deleteItemAsync("auth_token");
      await SecureStore.deleteItemAsync("user_data");
      setToken(null);
      setUser(null);
      disconnectSocket();
      Alert.alert(
        "Session Expired",
        "Your session has expired. Please log in again.",
        [{ text: "OK" }]
      );
    });
  }, []);

  // 3. Routing Logic based on Auth State
  useEffect(() => {
    if (!isReady) return;

    const inAuthGroup = segments[0] === '(tabs)';
    const AUTH_SCREENS = ['login', 'signup', 'forgot-password', 'verify-email'];
    const isAuthScreen = AUTH_SCREENS.includes(segments[0] as string);

    if (!token && inAuthGroup) {
      // Redirect to login if unauthenticated and trying to access protected tabs
      router.replace('/login');
    } else if (token && isAuthScreen) {
      // Redirect to tabs if already authenticated and trying to visit auth screens
      router.replace('/(tabs)');
    }
  }, [token, segments, isReady]);

  const signIn = async (newToken: string, newUser: any) => {
    setToken(newToken);
    setUser(newUser);
    await SecureStore.setItemAsync("auth_token", newToken);
    await SecureStore.setItemAsync("user_data", JSON.stringify(newUser));
    // Join the socket room for this staff member immediately after login
    joinStaffRoom();
  };

  const signOut = async () => {
    setToken(null);
    setUser(null);
    await SecureStore.deleteItemAsync("auth_token");
    await SecureStore.deleteItemAsync("user_data");
    // Tear down the socket so we don't receive events for the old user
    disconnectSocket();
  };

  if (!isReady) {
    return (
      <View style={styles.splash}>
        <StatusBar style="dark" />
        <Image source={require('../assets/images/logo.png')} style={styles.splashLogo} accessibilityLabel="Pristine Health Staffing" />
        <ActivityIndicator size="small" color={colors.brand} />
        <AppText variant="caption" color="textMuted">
          Starting up…
        </AppText>
      </View>
    );
  }

  return (
    <AuthContext.Provider value={{ token, user, signIn, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

// 4. Root Layout Definition
export default function RootLayout() {
  return (
    <AuthProvider>
      {/* Each screen sets its own status bar text: light over the navy band, dark on the
          white sign-in screens. The phone's dark mode does not change it. */}
      <Stack
        screenOptions={{
          // Pushed screens share one header: a navy strip, then a rounded sheet with the title.
          header: ({ options, navigation, back }) => (
            <StackHeader title={options.title ?? ""} onBack={back ? navigation.goBack : undefined} />
          ),
          contentStyle: { backgroundColor: colors.bg },
          // On iOS the status bar follows the screen on top, so it is set here as
          // well as by the <StatusBar> each screen renders (which Android uses).
          statusBarStyle: "light",
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false, statusBarStyle: "dark" }} />
        <Stack.Screen name="signup" options={{ headerShown: false, statusBarStyle: "dark" }} />
        <Stack.Screen name="forgot-password" options={{ headerShown: false, statusBarStyle: "dark" }} />
        <Stack.Screen name="verify-email" options={{ headerShown: false, statusBarStyle: "dark" }} />
        <Stack.Screen name="modal" options={{ presentation: "modal" }} />
        <Stack.Screen name="timesheet-modal" options={{ presentation: "modal", headerShown: false }} />
        <Stack.Screen name="tasks/[id]" options={{ title: "Shift" }} />
        <Stack.Screen name="tasks/end-shift" options={{ title: "End shift" }} />
        <Stack.Screen name="timesheets/[id]" options={{ title: "Timesheet" }} />
      </Stack>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  splash: { flex: 1, alignItems: "center", justifyContent: "center", gap: space.md, backgroundColor: colors.surface },
  splashLogo: { width: 190, height: 95, resizeMode: "contain", marginBottom: space.md },
});
