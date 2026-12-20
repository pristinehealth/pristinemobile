import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, View } from "react-native";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "expo-router";
import { useFocusEffect } from 'expo-router';
import { fetchWithAuth } from "../../lib/api";
import { getSocket, joinStaffRoom } from '../../lib/socket';
import { formatLongDay, initials } from "../../lib/format";
import { useAuth } from "../_layout";
import ActiveShiftCard from "../../components/ActiveShiftCard";
import AppText from "../../components/AppText";
import Card from "../../components/Card";
import StatTabs from "../../components/StatTabs";
import ShiftCard from "../../components/ShiftCard";
import { EmptyState, Skeleton } from "../../components/Feedback";
import { ScreenHeader } from "../../components/Layout";
import { colors, GUTTER, space } from "../../theme";

type FilterType = 'All' | 'Today' | 'Upcoming' | 'Completed';

const EMPTY_MESSAGE: Record<FilterType, { title: string; message: string }> = {
  Today: { title: 'Nothing scheduled today', message: 'Shifts assigned to you for today will show up here.' },
  Upcoming: { title: 'No upcoming shifts', message: 'New shifts appear here as soon as they are assigned to you.' },
  Completed: { title: 'No completed shifts yet', message: 'Shifts you finish will be listed here.' },
  All: { title: 'No shifts yet', message: 'You have no assigned shifts right now.' },
};

/** Placeholder cards shown while the first page of shifts loads. */
function ShiftListSkeleton() {
  return (
    <View style={styles.list} accessibilityLabel="Loading shifts">
      {[0, 1, 2].map((i) => (
        <Card key={i} style={styles.skeletonCard}>
          <View style={styles.skeletonRow}>
            <Skeleton style={styles.skeletonDate} />
            <View style={styles.skeletonLines}>
              <Skeleton style={styles.skeletonTitle} />
              <Skeleton style={styles.skeletonLine} />
            </View>
          </View>
        </Card>
      ))}
    </View>
  );
}

export default function HomeTab() {
  const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Pagination State
  const [startIdx, setStartIdx] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [fetchingMore, setFetchingMore] = useState(false);
  const LENGTH = 25;

  // Filter State
  const [activeFilter, setActiveFilter] = useState<FilterType>('Today');
  const [counts, setCounts] = useState({ all: 0, today: 0, upcoming: 0, completed: 0 });

  const router = useRouter();
  const { user } = useAuth();

  // ── Real-time socket listener ──────────────────────────────────────────
  useEffect(() => {
    let active = true;
    const handler = () => {
      if (!active) return;
      console.log('[Socket.IO] shift event received — refreshing tasks');
      loadTasks(true, 0);
    };
    (async () => {
      await joinStaffRoom();
      const socket = getSocket();
      if (!socket || !active) return;
      socket.on('shift:ended', handler);
      socket.on('shift:started', handler);   // ← refresh on start too
    })();
    return () => {
      active = false;
      getSocket()?.off('shift:ended', handler);
      getSocket()?.off('shift:started', handler);
    };
  }, []);

  // ── Refresh whenever the tab comes back into focus ─────────────────────
  // Catches status changes from starting/ending a shift on the detail screen.
  useFocusEffect(
    useCallback(() => {
      loadTasks(true, 0);
    }, [])
  );
  // ──────────────────────────────────────────────────────────────────────────

  // Helper: detect if a task has an open (unended) timesheet
  const taskHasActiveShift = (t: any): boolean =>
    (t.timesheets || []).some(
      (ts: any) => ts.end_time === null || ts.end_time === '0' || ts.end_time === ''
    );

  const loadTasks = async (isRefresh = false, currentStart = 0) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else if (currentStart > 0) {
        setFetchingMore(true);
      } else {
        setLoading(true);
      }

      const res = await fetchWithAuth(`/api/mobile/tasks?start=${currentStart}&length=${LENGTH}`);
      const json = (await res.json()) as any;

      if (json.success && json.data) {
        let newTasks;
        if (currentStart === 0 || isRefresh) {
          newTasks = json.data;
        } else {
          const existingIds = new Set(tasks.map((t: any) => String(t.id)));
          const fresh = json.data.filter((t: any) => !existingIds.has(String(t.id)));
          newTasks = [...tasks, ...fresh];
        }

        setTasks(newTasks);
        setStartIdx(currentStart + LENGTH);

        if (json.meta && json.meta.total) {
          setHasMore(newTasks.length < json.meta.total);
        } else {
          setHasMore(json.data.length === LENGTH);
        }

        // ── Counts calculation — tasks with an open timesheet always count as Today ──
        const now = new Date();
        const pad = (n: number) => n.toString().padStart(2, '0');
        const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

        let cToday = 0, cUpcoming = 0, cCompleted = 0;

        newTasks.forEach((t: any) => {
          const hasActive = taskHasActiveShift(t);
          if (t.status === "5") {
            cCompleted++;
          } else if (t.status === "4" || hasActive) {
            // In Progress or has open timesheet → always Today
            cToday++;
          } else if (!t.startdate || t.startdate === '0000-00-00') {
            cUpcoming++;
          } else if (t.startdate.split(' ')[0] === todayStr) {
            cToday++;
          } else {
            cUpcoming++;
          }
        });

        setCounts({
          all: newTasks.length,
          today: cToday,
          upcoming: cUpcoming,
          completed: cCompleted
        });
      }
    } catch (err) {
      console.error("Failed to load tasks", err);
      if (currentStart === 0 || isRefresh) {
        setTasks([]);
      }
      setHasMore(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
      setFetchingMore(false);
    }
  };

  useEffect(() => {
    loadTasks(false, 0);
  }, []);

  const onRefresh = () => {
    setHasMore(true);
    loadTasks(true, 0);
  };

  const handleLoadMore = () => {
    if (!hasMore || fetchingMore || loading || refreshing) return;
    loadTasks(false, startIdx);
  };

  // ── Active shift banner ──────────────────────────────────────────
  const activeShiftTask = tasks.find((t) => t.status !== '5' && taskHasActiveShift(t));

  // Derive the unix start_time from the open timesheet so we can show a live elapsed timer
  const activeTimesheetEntry = activeShiftTask
    ? (activeShiftTask.timesheets || []).find(
      (ts: any) => ts.end_time === null || ts.end_time === '0' || ts.end_time === ''
    )
    : null;
  const activeStartTimeUnix = activeTimesheetEntry
    ? (/^\d+$/.test(String(activeTimesheetEntry.start_time))
      ? parseInt(activeTimesheetEntry.start_time)
      : Math.floor(new Date(String(activeTimesheetEntry.start_time).replace(' ', 'T')).getTime() / 1000))
    : null;
  // ──────────────────────────────────────────────────────────

  // Compute purely filtered list for UI rendering
  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

  const filteredTasks = tasks.filter((t) => {
    if (activeFilter === 'All') return true;
    if (activeFilter === 'Completed') return t.status === "5";

    const hasActive = taskHasActiveShift(t);

    if (activeFilter === 'Today') {
      // In Progress OR has an open timesheet (regardless of scheduled date) OR scheduled today
      return t.status !== "5" && (
        t.status === '4' ||
        hasActive ||
        (t.startdate && t.startdate !== '0000-00-00' && t.startdate.split(' ')[0] === todayStr)
      );
    }
    if (activeFilter === 'Upcoming') {
      // Only Not Started tasks with no open timesheet that aren't today
      return t.status === '1' && !hasActive && (
        !t.startdate || t.startdate === '0000-00-00' || t.startdate.split(' ')[0] !== todayStr
      );
    }
    return true;
  }).sort((a, b) => {
    if (activeFilter === 'Completed') {
      const getCompletionDateStr = (task: any) => {
        if (task.datefinished) return task.datefinished;
        if (task.timesheets && task.timesheets.length > 0) {
          const maxEnd = Math.max(...task.timesheets.map((ts: any) => parseInt(ts.end_time || "0")));
          if (maxEnd > 0) return new Date(maxEnd * 1000).toISOString().replace('T', ' ').split('.')[0];
        }
        return task.startdate || '';
      };
      return getCompletionDateStr(b).localeCompare(getCompletionDateStr(a));
    }

    // Upcoming / Today / All — soonest startdate first, undated tasks go to the end
    const aDate = a.startdate && a.startdate !== '0000-00-00' ? a.startdate : '9999-99-99';
    const bDate = b.startdate && b.startdate !== '0000-00-00' ? b.startdate : '9999-99-99';
    return aDate.localeCompare(bDate);
  });

  const openShift = (item: any) =>
    item.status === "5" ? router.push(`/timesheet-modal?taskId=${item.id}`) : router.push(`/tasks/${item.id}`);

  const empty = EMPTY_MESSAGE[activeFilter];

  return (
    <View style={styles.screen}>
      <ScreenHeader
        eyebrow={formatLongDay(now)}
        title={user?.firstname ? `Hi, ${user.firstname} 👋` : 'My shifts'}
        right={
          <Pressable
            onPress={() => router.push('/(tabs)/profile')}
            accessibilityRole="button"
            accessibilityLabel="Open my profile"
            hitSlop={6}
            style={({ pressed }) => [styles.avatar, pressed && styles.avatarPressed]}
          >
            <AppText variant="bodyStrong" color="onDark">
              {initials(user?.firstname, user?.lastname)}
            </AppText>
          </Pressable>
        }
      >
        <StatTabs<FilterType>
          value={activeFilter}
          onChange={setActiveFilter}
          options={[
            { key: 'Today', label: 'Today', count: counts.today },
            { key: 'Upcoming', label: 'Upcoming', count: counts.upcoming },
            { key: 'Completed', label: 'Completed', count: counts.completed },
          ]}
        />
      </ScreenHeader>

      {loading ? (
        <ShiftListSkeleton />
      ) : (
        <FlatList
          data={filteredTasks}
          keyExtractor={(item, index) => `task-${String(item.id)}-${index}`}
          renderItem={({ item }) => <ShiftCard item={item} onPress={() => openShift(item)} />}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.brand} />
          }
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.5}
          ListHeaderComponent={
            activeShiftTask ? (
              <ActiveShiftCard
                task={activeShiftTask}
                startTimeUnix={activeStartTimeUnix}
                onPress={() => router.push(`/tasks/${activeShiftTask.id}`)}
              />
            ) : undefined
          }
          ListFooterComponent={
            fetchingMore ? (
              <View style={styles.footer}>
                <ActivityIndicator size="small" color={colors.brand} />
              </View>
            ) : undefined
          }
          ListEmptyComponent={<EmptyState icon="calendar-blank-outline" title={empty.title} message={empty.message} />}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: GUTTER, paddingTop: space.lg, paddingBottom: space.xxxl },
  footer: { paddingVertical: space.xl, alignItems: 'center' },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.28)',
  },
  avatarPressed: { backgroundColor: 'rgba(255, 255, 255, 0.3)' },
  skeletonCard: { marginBottom: space.md },
  skeletonRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  skeletonDate: { width: 52, height: 56, borderRadius: 14 },
  skeletonLines: { flex: 1, gap: space.sm },
  skeletonTitle: { height: 16, width: '70%' },
  skeletonLine: { height: 12, width: '45%' },
});
