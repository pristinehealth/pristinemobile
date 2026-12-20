import { Alert, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useEffect, useState } from "react";
import Constants from 'expo-constants';
import { fetchWithAuth } from "../../lib/api";
import { formatDate, initials } from "../../lib/format";
import { useAuth } from "../_layout";
import AppText from "../../components/AppText";
import Button from "../../components/Button";
import Card from "../../components/Card";
import Pill from "../../components/Pill";
import { LoadingView } from "../../components/Feedback";
import { InfoRow, ScreenHeader, SectionLabel } from "../../components/Layout";
import { colors, GUTTER, space } from "../../theme";

export default function ProfileTab() {
    const [profile, setProfile] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [deleting, setDeleting] = useState(false);
    const { signOut } = useAuth();

    const handleLogout = () => {
        Alert.alert(
            "Log Out",
            "Are you sure you want to log out of Pristine Staffing?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Log Out",
                    style: "destructive",
                    onPress: async () => {
                        await signOut();
                    }
                }
            ]
        );
    };

    const handleDeleteAccount = () => {
        Alert.alert(
            "Delete Account",
            "Are you sure you want to delete your account? This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        setDeleting(true);
                        try {
                            const res = await fetchWithAuth("/api/mobile/profile", { method: 'DELETE' });
                            const text = await res.text();

                            let json: any = {};
                            try {
                                json = text ? JSON.parse(text) : {};
                            } catch (e) {
                                console.error("API Error Response Text:", text);
                            }

                            if (res.ok && (json.success || text === "")) {
                                Alert.alert("Account Deleted", "Your account has been successfully deleted.", [
                                    { text: "OK", onPress: signOut }
                                ]);
                            } else {
                                Alert.alert("Error", json.error || `Failed to delete account (Status: ${res.status})`);
                            }
                        } catch (err: any) {
                            console.error("Failed to delete account", err);
                            Alert.alert("Error", err.message || "Failed to connect to server");
                        } finally {
                            setDeleting(false);
                        }
                    }
                }
            ]
        );
    };

    const loadProfile = async () => {
        try {
            const res = await fetchWithAuth("/api/mobile/profile");
            const json: any = await res.json();
            if (json.success && json.data) {
                setProfile(json.data);
            }
        } catch (err) {
            console.error("Failed to load profile", err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadProfile();
    }, []);

    const onRefresh = () => {
        setRefreshing(true);
        loadProfile();
    };

    const name = [profile?.firstname, profile?.lastname].filter(Boolean).join(' ');
    const version = Constants.expoConfig?.version;

    return (
        <View style={styles.screen}>
            <ScreenHeader title="Profile" />
            {loading ? (
                <LoadingView />
            ) : (
                <ScrollView
                    contentContainerStyle={styles.content}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
                    }
                >
                    <Card style={styles.identity}>
                        <View style={styles.avatar}>
                            <AppText variant="title" color="onDark">
                                {initials(profile?.firstname, profile?.lastname)}
                            </AppText>
                        </View>
                        <View style={styles.identityText}>
                            <AppText variant="heading" numberOfLines={2}>
                                {name || 'Staff member'}
                            </AppText>
                            <Pill label="Staff member" tone="brand" icon="badge-account-horizontal-outline" />
                        </View>
                    </Card>

                    <SectionLabel>Contact</SectionLabel>
                    <Card style={styles.group}>
                        <InfoRow icon="email-outline" label="Email address" value={profile?.email || 'Not provided'} />
                        <InfoRow icon="phone-outline" label="Phone number" value={profile?.phonenumber || 'Not provided'} />
                        <InfoRow
                            icon="calendar-account-outline"
                            label="Date joined"
                            value={profile?.datecreated ? formatDate(new Date(String(profile.datecreated).replace(' ', 'T'))) : 'Not provided'}
                            last
                        />
                    </Card>

                    <SectionLabel>Account</SectionLabel>
                    <Button label="Log out" icon="logout" variant="secondary" onPress={handleLogout} />
                    <Button
                        label="Delete my account"
                        icon="delete-outline"
                        variant="dangerGhost"
                        size="md"
                        onPress={handleDeleteAccount}
                        loading={deleting}
                        loadingLabel="Deleting…"
                        style={styles.delete}
                    />

                    {version ? (
                        <AppText variant="caption" color="textDisabled" align="center" style={styles.version}>
                            Pristine Health · version {version}
                        </AppText>
                    ) : null}
                </ScrollView>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    content: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.huge },
    identity: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.xl },
    identityText: { flex: 1, gap: space.sm },
    avatar: {
        width: 68,
        height: 68,
        borderRadius: 34,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.brand,
    },
    group: { paddingVertical: space.xs },
    delete: { marginTop: space.sm },
    version: { marginTop: space.xxl },
});
