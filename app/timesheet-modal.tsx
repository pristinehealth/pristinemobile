import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../lib/api";
import Button from "../components/Button";
import TimesheetSummary from "../components/TimesheetSummary";
import { EmptyState, LoadingView } from "../components/Feedback";
import { ModalHeader } from "../components/Layout";
import { colors, GUTTER, space } from "../theme";

export default function TimesheetModalScreen() {
    const { taskId } = useLocalSearchParams();
    const router = useRouter();

    const [timesheet, setTimesheet] = useState<any>(null);
    const [task, setTask] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await fetchWithAuth(`/api/mobile/tasks/${taskId}`);
                const json = (await res.json()) as any;

                if (json.success && json.data) {
                    const foundTask = json.data;
                    setTask(foundTask);
                    if (foundTask.timesheets && foundTask.timesheets.length > 0) {
                        const toMs = (ts: any) => {
                            const v = String(ts.end_time || '0');
                            return /^\d{10,}$/.test(v)
                                ? parseInt(v) * 1000
                                : new Date(v.replace(' ', 'T')).getTime() || 0;
                        };
                        const completedTimesheets = foundTask.timesheets
                            .filter((ts: any) => ts.end_time && ts.end_time !== "0")
                            .sort((a: any, b: any) => toMs(b) - toMs(a)); // most recently ended first
                        if (completedTimesheets.length > 0) {
                            setTimesheet(completedTimesheets[0]);
                        }
                    }
                }
            } catch (err) {
                console.error("Failed to load task timesheet details", err);
            } finally {
                setLoading(false);
            }
        };

        if (taskId) fetchData();
        else setLoading(false);
    }, [taskId]);

    if (loading) {
        return (
            <View style={styles.screen}>
                <LoadingView />
            </View>
        );
    }

    if (!timesheet) {
        return (
            <View style={[styles.screen, styles.centered]}>
                <EmptyState
                    icon="timeline-alert-outline"
                    title="No timesheet found"
                    message="We couldn't find a completed timesheet record for this shift."
                    action={<Button label="Close" variant="secondary" size="md" onPress={() => router.back()} />}
                />
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ModalHeader title="Completed shift" onClose={() => router.back()} />
            <ScrollView contentContainerStyle={styles.content}>
                <TimesheetSummary taskName={task?.name} timesheet={timesheet} completed />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    centered: { justifyContent: 'center' },
    content: { paddingHorizontal: GUTTER, paddingTop: space.xl, paddingBottom: space.huge },
});
