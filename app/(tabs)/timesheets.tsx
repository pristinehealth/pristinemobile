import { ActivityIndicator, FlatList, RefreshControl, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { fetchWithAuth } from "../../lib/api";
import { getSocket, joinStaffRoom } from '../../lib/socket';
import { formatTimeRange, hoursBetween, stampToDate } from "../../lib/format";
import AppText from "../../components/AppText";
import Card from "../../components/Card";
import DateBlock from "../../components/DateBlock";
import { EmptyState, Skeleton } from "../../components/Feedback";
import { ScreenHeader } from "../../components/Layout";
import { colors, GUTTER, radius, space } from "../../theme";

/** One finished shift: the day, what it was, when, and the hours logged. */
function TimesheetRow({ ts, onPress }: { ts: any; onPress: () => void }) {
    const s = stampToDate(ts.start_time);
    const e = stampToDate(ts.end_time);
    const hours = hoursBetween(s, e);

    return (
        <Card onPress={onPress} style={styles.row} accessibilityLabel={`${ts.task_name || 'Unknown shift'}, ${s.toLocaleDateString()}, ${hours} hours`}>
            <DateBlock date={s} />
            <View style={styles.rowBody}>
                <AppText variant="subheading" numberOfLines={1}>
                    {ts.task_name || 'Unknown shift'}
                </AppText>
                <AppText variant="callout" color="textMuted" numberOfLines={1}>
                    {formatTimeRange(s, e)}
                </AppText>
            </View>
            <View style={styles.hours}>
                <AppText variant="calloutStrong" color="brand">
                    {hours}h
                </AppText>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={22} color={colors.textDisabled} />
        </Card>
    );
}

function TimesheetListSkeleton() {
    return (
        <View style={styles.list} accessibilityLabel="Loading timesheets">
            {[0, 1, 2, 3].map((i) => (
                <Card key={i} style={styles.row}>
                    <Skeleton style={styles.skeletonDate} />
                    <View style={styles.skeletonLines}>
                        <Skeleton style={styles.skeletonTitle} />
                        <Skeleton style={styles.skeletonLine} />
                    </View>
                </Card>
            ))}
        </View>
    );
}

export default function TimesheetsScreen() {
    const [timesheets, setTimesheets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);

    // Pagination State
    const [startIdx, setStartIdx] = useState(0);
    const [hasMore, setHasMore] = useState(true);
    const [fetchingMore, setFetchingMore] = useState(false);
    const LENGTH = 25;

    const router = useRouter();

    const fetchAllData = async (isRefresh = false, currentStart = 0) => {
        try {
            if (isRefresh) {
                setRefreshing(true);
            } else if (currentStart > 0) {
                setFetchingMore(true);
            } else {
                setLoading(true);
            }

            const res = await fetchWithAuth(`/api/mobile/timesheets?start=${currentStart}&length=${LENGTH}`);
            const json = (await res.json()) as any;

            if (json.success && json.data) {
                let newTs;
                if (currentStart === 0 || isRefresh) {
                    newTs = json.data;
                } else {
                    newTs = [...timesheets, ...json.data];
                }

                setTimesheets(newTs);
                setStartIdx(currentStart + LENGTH);

                if (json.meta && json.meta.total) {
                    setHasMore(newTs.length < json.meta.total);
                } else {
                    setHasMore(json.data.length === LENGTH);
                }
            }
        } catch (err) {
            console.error("Failed to load timesheets", err);
            if (currentStart === 0 || isRefresh) {
                setTimesheets([]);
            }
            setHasMore(false);
        } finally {
            setLoading(false);
            setRefreshing(false);
            setFetchingMore(false);
        }
    };

    useEffect(() => {
        fetchAllData(false, 0);
    }, []);

    // ── Real-time socket listener ────────────────────────────────────────
    useEffect(() => {
        let active = true;
        const handler = () => {
            if (!active) return;
            console.log('[Socket.IO] shift:ended received — refreshing timesheets');
            setStartIdx(0);
            setHasMore(true);
            fetchAllData(true, 0);
        };
        (async () => {
            await joinStaffRoom();        // ensures socket is authenticated & connected
            const socket = getSocket();
            if (!socket || !active) return;
            socket.on('shift:ended', handler);
        })();
        return () => {
            active = false;
            const socket = getSocket();
            socket?.off('shift:ended', handler);
        };
    }, []);
    // ────────────────────────────────────────────────────────────────────


    const onRefresh = () => {
        setHasMore(true);
        fetchAllData(true, 0);
    };

    const handleLoadMore = () => {
        if (!hasMore || fetchingMore || loading || refreshing) return;
        fetchAllData(false, startIdx);
    };

    return (
        <View style={styles.screen}>
            <ScreenHeader title="Timesheets" subtitle="Your logged shifts and hours." />

            {loading && !refreshing ? (
                <TimesheetListSkeleton />
            ) : (
                <FlatList
                    data={timesheets}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => <TimesheetRow ts={item} onPress={() => router.push(`/timesheets/${item.id}`)} />}
                    contentContainerStyle={styles.list}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
                    }
                    onEndReached={handleLoadMore}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={
                        fetchingMore ? (
                            <View style={styles.footer}>
                                <ActivityIndicator size="small" color={colors.brand} />
                            </View>
                        ) : undefined
                    }
                    ListEmptyComponent={
                        <EmptyState
                            icon="clock-outline"
                            title="No timesheets yet"
                            message="Each shift you complete is logged here with its hours."
                        />
                    }
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxxl },
    footer: { paddingVertical: space.xl, alignItems: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: space.md, marginBottom: space.md },
    rowBody: { flex: 1, gap: 2 },
    hours: { paddingHorizontal: space.md, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.brandSoft },
    skeletonDate: { width: 52, height: 56, borderRadius: radius.md },
    skeletonLines: { flex: 1, gap: space.sm },
    skeletonTitle: { height: 16, width: '65%' },
    skeletonLine: { height: 12, width: '40%' },
});
