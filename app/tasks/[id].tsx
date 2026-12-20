import { Alert, Modal, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState, useRef } from "react";
import { fetchWithAuth } from "../../lib/api";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import LiveTimer from "../../components/LiveTimer";
import AppText from "../../components/AppText";
import Button from "../../components/Button";
import Card from "../../components/Card";
import Pill from "../../components/Pill";
import { EmptyState, LoadingView, Notice } from "../../components/Feedback";
import { BottomBar, CardHeading, IconTile, InfoRow, ModalHeader, Sheet } from "../../components/Layout";
import { dayFromStamp, formatLongDay, formatTime, formatTimeRange, shiftWindow } from "../../lib/format";
import { clockInOpensUnix, useStartGuard } from "../../lib/startGuard";
import { stopGuardAt, timesheetStartUnix, useStopGuard } from "../../lib/stopGuard";
import { colors, GUTTER, radius, shadow, space } from "../../theme";
import * as Location from 'expo-location';
import MapView, { Marker, Circle, PROVIDER_GOOGLE } from 'react-native-maps';

// Haversine formula to get distance in meters
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3; // Earth radius in meters
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * rad) * Math.cos(lat2 * rad) *
        Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

export default function TaskDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();

    const [task, setTask] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [verifyingLocation, setVerifyingLocation] = useState(false);
    const mapRef = useRef<MapView>(null);
    const [locationPermission, setLocationPermission] = useState(false);
    const [mapModalVisible, setMapModalVisible] = useState(false);
    const [showAgreementModal, setShowAgreementModal] = useState(false);
    const [instructionsOpen, setInstructionsOpen] = useState(false);

    const SHIFT_AGREEMENT_TEXT =
        "By starting this shift, I confirm I will work only the assigned hours. " +
        "Any hours beyond what was scheduled must be pre-approved by management BEFORE they are worked. " +
        "Unapproved overtime will not be compensated.";

    // Request ambient location permissions for the map
    useEffect(() => {
        (async () => {
            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status === 'granted') {
                setLocationPermission(true);
            }
        })();
    }, []);

    // Fetch Task Details — direct by ID to avoid pagination limits
    const fetchAllData = async (isRefresh = false) => {
        try {
            const res = await fetchWithAuth(`/api/mobile/tasks/${id}${isRefresh ? '?refresh=true' : ''}`);
            const json = (await res.json()) as any;

            if (json.success && json.data) {
                setTask(json.data);
            }
        } catch (err) {
            console.error("Failed to load task details", err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        fetchAllData();
    }, [id]);

    const onRefresh = () => {
        setRefreshing(true);
        fetchAllData(true);
    };

    const handleTimerAction = async (action: 'start' | 'stop') => {
        try {
            let userLat = undefined;
            let userLng = undefined;

            if (action === 'start') {
                if (hasCoordinates) {
                    setVerifyingLocation(true);

                    let { status } = await Location.requestForegroundPermissionsAsync();
                    if (status !== 'granted') {
                        setVerifyingLocation(false);
                        Alert.alert('Permission Denied', 'Location permissions are required to start shifts at this facility.');
                        return;
                    }

                    // Performance Upgrade: Use `getLastKnownPositionAsync` for instant resolution from OS Cache.
                    // Fallback to low-accuracy fetch if the cache is totally cold.
                    let location = await Location.getLastKnownPositionAsync();
                    if (!location) {
                        location = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
                    }

                    userLat = location.coords.latitude;
                    userLng = location.coords.longitude;

                    setVerifyingLocation(false);
                }
            }

            setActionLoading(true);

            const payload: any = {
                task_id: id,
                action: action,
                note: action === 'start'
                    ? `[SHIFT AGREEMENT] ${SHIFT_AGREEMENT_TEXT}`
                    : `Shift stopped via Mobile App`
            };

            // Pass coordinates down to the CRM API for secure server-side verification
            if (userLat !== undefined && userLng !== undefined) {
                payload.user_lat = userLat;
                payload.user_lng = userLng;
            }

            const res = await fetchWithAuth("/api/mobile/timesheets/action", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const json = (await res.json()) as any;
            if (res.ok && json.success) {
                if (action === 'start') {
                    setTask((prev: any) => {
                        if (!prev) return prev;
                        return {
                            ...prev,
                            status: '4',
                            timesheets: [...(prev.timesheets || []), {
                                task_id: id,
                                start_time: String(Math.floor(Date.now() / 1000)),
                                end_time: "0"
                            }]
                        };
                    });
                }
                Alert.alert(action === 'start' ? "Shift Started" : "Shift Ended",
                    action === 'start' ? "Your time is now being tracked locally." : "Timesheet successfully submitted and sent to the administrator for review.");
                onRefresh();
            } else if (res.status === 409 && json.active_task_id) {
                // Another shift is already running — offer to deep-link to it
                Alert.alert(
                    'Shift Already Active',
                    json.error || 'You have an open shift that must be ended first.',
                    [
                        {
                            text: 'Go to Open Shift',
                            onPress: () => router.push(`/tasks/${json.active_task_id}`)
                        },
                        { text: 'Cancel', style: 'cancel' }
                    ]
                );
            } else {
                throw new Error(json.error || `Failed to ${action} shift`);
            }
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setActionLoading(false);
            setVerifyingLocation(false);
        }
    };

    // Check explicitly for '0' or '' or null which are native "Ongoing" states inside Perfex
    const nativeActiveTimesheet = task?.timesheets?.find((ts: any) => ts.end_time === null || ts.end_time === "0" || ts.end_time === "");
    const isTimerRunning = !!(nativeActiveTimesheet && nativeActiveTimesheet.task_id === id);
    const activeStartTime = timesheetStartUnix(nativeActiveTimesheet?.start_time);

    // 15-minute stop guard. The hook keeps the countdown current while the
    // caregiver is waiting, so the button unlocks on its own.
    const guardStart = isTimerRunning ? activeStartTime : null;
    const stopGuard = useStopGuard(guardStart);
    const canStopShift = stopGuard.canStop;

    // Early clock-in guard: the server refuses a start before this moment,
    // so the button stays locked until then and unlocks on its own.
    const startGuard = useStartGuard(isTimerRunning ? null : clockInOpensUnix(task));

    if (loading && !refreshing) {
        return (
            <View style={styles.screen}>
                <LoadingView />
            </View>
        );
    }

    if (!task && !loading) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <EmptyState
                    icon="calendar-remove-outline"
                    title="Shift not found"
                    message="This shift may have been removed or reassigned."
                    action={<Button label="Go back" variant="secondary" size="md" onPress={() => router.back()} />}
                />
            </View>
        );
    }

    // Check if another shift is active globally to prevent dual-timer confusion
    const isAnotherShiftActive = !isTimerRunning && (nativeActiveTimesheet && nativeActiveTimesheet.task_id !== id);

    const clientData = task.project_data?.client_data;

    // Pre-Extract coordinates for Map Rendering
    const customFields = task?.project_data?.customfields || [];
    const latField = customFields.find((f: any) => f.label?.toLowerCase().includes("latitude"));
    const lngField = customFields.find((f: any) => f.label?.toLowerCase().includes("longitude"));
    const targetLat = latField?.value ? parseFloat(latField.value) : null;
    const targetLng = lngField?.value ? parseFloat(lngField.value) : null;
    const hasCoordinates =
        targetLat !== null &&
        Number.isFinite(targetLat) &&
        targetLng !== null &&
        Number.isFinite(targetLng) &&
        targetLat >= -90 &&
        targetLat <= 90 &&
        targetLng >= -180 &&
        targetLng <= 180;
    const radiusField = customFields.find((f: any) => f.label?.toLowerCase().includes("radius"));
    const rawRadius = radiusField && !isNaN(parseFloat(radiusField.value)) ? parseFloat(radiusField.value) : 50;
    const allowedRadius = Number.isFinite(rawRadius) && rawRadius > 0 ? rawRadius : 50;

    const addressField = customFields.find((f: any) => f.label?.toLowerCase().includes("address"));
    const cityField = customFields.find((f: any) => f.label?.toLowerCase().includes("city"));
    const stateField = customFields.find((f: any) => f.label?.toLowerCase().includes("state") || f.label?.toLowerCase() === "st");
    const zipField = customFields.find((f: any) => f.label?.toLowerCase().includes("zip") || f.label?.toLowerCase() === "postal");

    // Convert meters to coordinate delta (1 lat degree = ~111km)
    // Multiplied by 3 to give the circle some nice padding inside the map view
    const coordDelta = (allowedRadius * 3) / 111000;
    // Enforce a minimum zoom out of ~0.002 to avoid being confusingly close
    const zoomDelta = Math.max(coordDelta, 0.002);

    // --- Date Guard: shift can only start on its scheduled date ---
    const todayStr = new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD in local time
    const rawTaskDate = task?.startdate || '';
    const taskDateStr = rawTaskDate ? String(rawTaskDate).split(' ')[0].split('T')[0] : '';
    const isWrongDate = !isTimerRunning && taskDateStr && todayStr !== taskDateStr;

    const scheduledDay = dayFromStamp(task.startdate);
    const scheduledWindow = shiftWindow(task);
    const instructions: string = (task.description || "").replace(/<[^>]+>/g, "").trim();
    // Long instructions start folded to four lines.
    const instructionsLong = instructions.length > 170 || instructions.split("\n").length > 4;
    const isTooEarly = !isWrongDate && startGuard.tooEarly && !!startGuard.opensAt;
    const startBlocked = task.status === "5" || isAnotherShiftActive || isWrongDate || isTooEarly;
    const startLabel = task.status === "5"
        ? "Shift complete"
        : isAnotherShiftActive ? "Another shift active"
            : isWrongDate ? "Not scheduled today"
                : isTooEarly ? `Opens at ${formatTime(startGuard.opensAt!)}` : "Start shift";

    return (
        <View style={styles.screen}>

            <ScrollView
                contentContainerStyle={styles.content}
                refreshControl={
                    <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
                }
            >

                {/* Task Title & Company */}
                <View style={styles.summary}>
                    {task.status === "5" ? (
                        <Pill label="Complete" tone="success" icon="check" />
                    ) : task.status === "4" ? (
                        <Pill label="In progress" tone="success" dot />
                    ) : (
                        <Pill label="Scheduled" tone="success" />
                    )}
                    <AppText variant="title" accessibilityRole="header">
                        {task.name}
                    </AppText>
                    {task.project_data && (
                        <AppText variant="body" color="textSecondary">
                            {task.project_data.name || "Unknown project"}
                        </AppText>
                    )}
                </View>

                {/* Running timer */}
                {isTimerRunning && activeStartTime && (
                    <View style={styles.timerCard}>
                        <AppText variant="overline" style={styles.timerLabel}>
                            Time on shift
                        </AppText>
                        <LiveTimer startTimeUnix={activeStartTime} size="large" showIcon={false} />
                        <AppText variant="callout" color="onDarkMuted">
                            Started at {formatTime(new Date(activeStartTime * 1000))}
                        </AppText>
                    </View>
                )}

                {/* Schedule */}
                <Card style={styles.group}>
                    <InfoRow
                        icon="calendar-blank-outline"
                        label="Date"
                        value={scheduledDay ? formatLongDay(scheduledDay) : 'Unscheduled'}
                        last={!scheduledWindow}
                    />
                    {scheduledWindow && (
                        <InfoRow
                            icon="clock-outline"
                            label="Scheduled time"
                            value={formatTimeRange(scheduledWindow.start, scheduledWindow.end)}
                            last
                        />
                    )}
                </Card>

                {/* Where: address, phone and a map preview */}
                {(clientData || hasCoordinates) && (
                    <Card style={styles.block}>
                        <CardHeading icon="map-marker" title="Location" />
                        {clientData && (addressField?.value || clientData.address) && (
                            <View style={styles.address}>
                                <AppText variant="bodyStrong" selectable>
                                    {(addressField?.value || clientData.address)?.replace(/<[^>]+>/g, '')}
                                </AppText>
                                {(cityField?.value || zipField?.value || clientData.city || clientData.zip) && (
                                    <AppText variant="body" color="textSecondary" selectable>
                                        {cityField?.value || clientData.city} {stateField?.value || clientData.state} {zipField?.value || clientData.zip}
                                    </AppText>
                                )}
                            </View>
                        )}

                        {clientData?.phonenumber && (
                            <View style={styles.phone}>
                                <MaterialCommunityIcons name="phone-outline" size={18} color={colors.textMuted} />
                                <AppText variant="callout" color="textSecondary" selectable>
                                    {clientData.phonenumber}
                                </AppText>
                            </View>
                        )}

                        {/* A still picture of the place; the full map opens from the button. */}
                        {hasCoordinates && (
                            <>
                                <View style={styles.mapPreview} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
                                    <MapView
                                        provider={PROVIDER_GOOGLE}
                                        style={StyleSheet.absoluteFill}
                                        liteMode
                                        scrollEnabled={false}
                                        zoomEnabled={false}
                                        rotateEnabled={false}
                                        pitchEnabled={false}
                                        toolbarEnabled={false}
                                        initialRegion={{
                                            latitude: targetLat!,
                                            longitude: targetLng!,
                                            latitudeDelta: 0.006,
                                            longitudeDelta: 0.006,
                                        }}
                                    >
                                        <Marker coordinate={{ latitude: targetLat!, longitude: targetLng! }} pinColor={colors.brand} />
                                    </MapView>
                                </View>
                                <Button
                                    label="View on map"
                                    icon="map-search-outline"
                                    variant="secondary"
                                    size="md"
                                    onPress={() => setMapModalVisible(true)}
                                />
                            </>
                        )}
                    </Card>
                )}

                {/* Description */}
                {instructions.length > 0 && (
                    <Card style={styles.block}>
                        <CardHeading icon="file-document-outline" title="Instructions" />
                        <AppText variant="callout" color="textSecondary" style={styles.instructions} numberOfLines={instructionsOpen || !instructionsLong ? undefined : 4}>
                            {instructions}
                        </AppText>
                        {instructionsLong && (
                            <Pressable
                                onPress={() => setInstructionsOpen((open) => !open)}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityState={{ expanded: instructionsOpen }}
                                style={styles.more}
                            >
                                <AppText variant="calloutStrong" color="brand">
                                    {instructionsOpen ? "Show less" : "Show more"}
                                </AppText>
                                <MaterialCommunityIcons name={instructionsOpen ? "chevron-up" : "chevron-down"} size={18} color={colors.brand} />
                            </Pressable>
                        )}
                    </Card>
                )}

            </ScrollView>

            <BottomBar>
                {/* Date-lock notice */}
                {isWrongDate && (
                    <Notice tone="warning" icon="calendar-alert">
                        Shift opens on {new Date(taskDateStr + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
                    </Notice>
                )}

                {/* Early clock-in notice */}
                {isTooEarly && task.status !== "5" && !isAnotherShiftActive && (
                    <Notice tone="warning" icon="clock-alert-outline">
                        Too early to clock in · opens at {formatTime(startGuard.opensAt!)}
                    </Notice>
                )}

                {/* 15-min stop notice */}
                {isTimerRunning && !canStopShift && (
                    <Notice tone="brand" icon="timer-sand">
                        Can stop after 15 min · {stopGuard.remainingLabel} remaining
                    </Notice>
                )}

                {isTimerRunning ? (
                    <Button
                        label="End shift"
                        icon="stop-circle-outline"
                        variant="danger"
                        dimmed={!canStopShift}
                        loading={actionLoading}
                        disabled={actionLoading || verifyingLocation}
                        onPress={() => {
                            // Checked against the clock at the moment of the tap, not the last render.
                            const guard = stopGuardAt(guardStart);
                            if (!guard.canStop) {
                                Alert.alert("Too Early", `You cannot stop the shift until at least 15 minutes have elapsed. Please wait ${guard.remainingLabel} more.`);
                                return;
                            }
                            router.push(`/tasks/end-shift?id=${id}`);
                        }}
                    />
                ) : (
                    <Button
                        label={startLabel}
                        icon={startBlocked ? undefined : "play-circle-outline"}
                        variant="success"
                        loading={verifyingLocation || actionLoading}
                        loadingLabel={verifyingLocation ? "Verifying location…" : undefined}
                        disabled={actionLoading || verifyingLocation || !!startBlocked}
                        // Show agreement modal before starting
                        onPress={() => setShowAgreementModal(true)}
                    />
                )}
            </BottomBar>

            {hasCoordinates && (
                <Modal visible={mapModalVisible} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setMapModalVisible(false)}>
                    <View style={styles.screen}>
                        <ModalHeader
                            title="Service location"
                            subtitle={`Clock in within ${allowedRadius} m  ·  ${targetLat}, ${targetLng}`}
                            onClose={() => setMapModalVisible(false)}
                        />
                        <MapView
                            ref={mapRef}
                            provider={PROVIDER_GOOGLE}
                            style={styles.map}
                            initialRegion={{
                                latitude: targetLat!,
                                longitude: targetLng!,
                                latitudeDelta: zoomDelta,
                                longitudeDelta: zoomDelta,
                            }}
                            showsUserLocation={locationPermission}
                            showsMyLocationButton={locationPermission}
                            onMapReady={() => console.log('[Map] onMapReady — tiles loading for', targetLat, targetLng)}
                        >
                            <Circle
                                center={{ latitude: targetLat!, longitude: targetLng! }}
                                radius={allowedRadius}
                                fillColor="rgba(29, 95, 208, 0.18)"
                                strokeColor="rgba(29, 95, 208, 0.85)"
                                strokeWidth={2}
                            />
                            <Marker
                                coordinate={{ latitude: targetLat!, longitude: targetLng! }}
                                title="Service Facility Location"
                                description={`Staff must be within ${allowedRadius}m`}
                            >
                                <View style={styles.marker}>
                                    <MaterialCommunityIcons name="home-city" size={20} color={colors.onDark} />
                                </View>
                            </Marker>
                        </MapView>

                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Centre the map on the service location"
                            style={({ pressed }) => [styles.recenter, pressed && styles.recenterPressed]}
                            onPress={() => {
                                mapRef.current?.animateToRegion({
                                    latitude: targetLat!,
                                    longitude: targetLng!,
                                    latitudeDelta: zoomDelta,
                                    longitudeDelta: zoomDelta,
                                }, 1000);
                            }}
                        >
                            <MaterialCommunityIcons name="target" size={20} color={colors.brand} />
                            <AppText variant="calloutStrong">Service location</AppText>
                        </Pressable>
                    </View>
                </Modal>
            )}

            {/* Agreement Modal */}
            <Sheet visible={showAgreementModal} onClose={() => setShowAgreementModal(false)}>
                <View style={styles.agreementIntro}>
                    <IconTile icon="shield-alert-outline" tint={colors.warning} bg={colors.warningSoft} size={52} />
                    <AppText variant="heading" align="center">
                        Before you start
                    </AppText>
                    <AppText variant="callout" color="textMuted" align="center">
                        Please read and acknowledge the following
                    </AppText>
                </View>

                <View style={styles.agreement}>
                    <AppText variant="callout" color="warningText" style={styles.instructions}>
                        {SHIFT_AGREEMENT_TEXT}
                    </AppText>
                </View>

                <Button
                    label="I agree & start shift"
                    icon="check-circle-outline"
                    variant="success"
                    onPress={() => {
                        setShowAgreementModal(false);
                        handleTimerAction('start');
                    }}
                />
                <Button label="Cancel" variant="ghost" size="md" onPress={() => setShowAgreementModal(false)} style={styles.cancel} />
            </Sheet>

        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    centered: { justifyContent: 'center' },
    content: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: space.xxxl },
    summary: { gap: space.sm, marginBottom: space.xl },
    timerCard: {
        backgroundColor: colors.night,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.nightBorder,
        padding: space.xl,
        marginBottom: space.lg,
        gap: 2,
    },
    timerLabel: { color: colors.successBright },
    group: { paddingVertical: space.xs },
    block: { marginTop: space.lg, gap: space.md },
    address: { gap: 2 },
    phone: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    mapPreview: { height: 132, borderRadius: radius.md, overflow: 'hidden', backgroundColor: colors.surfaceMuted },
    more: { flexDirection: 'row', alignItems: 'center', gap: 2, alignSelf: 'flex-start', minHeight: 28 },
    instructions: { lineHeight: 23 },
    map: { flex: 1 },
    marker: {
        padding: space.sm,
        borderRadius: radius.pill,
        borderWidth: 2,
        borderColor: colors.onDark,
        backgroundColor: colors.brand,
    },
    recenter: {
        position: 'absolute',
        bottom: space.huge,
        alignSelf: 'center',
        flexDirection: 'row',
        alignItems: 'center',
        gap: space.sm,
        minHeight: 46,
        paddingHorizontal: space.xl,
        borderRadius: radius.pill,
        backgroundColor: colors.surface,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
        ...shadow.raised,
    },
    recenterPressed: { backgroundColor: colors.surfaceMuted },
    agreementIntro: { alignItems: 'center', gap: space.xs, marginBottom: space.lg },
    agreement: {
        backgroundColor: colors.warningSoft,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.warningBorder,
        padding: space.lg,
        marginBottom: space.xl,
    },
    cancel: { marginTop: space.xs },
});
