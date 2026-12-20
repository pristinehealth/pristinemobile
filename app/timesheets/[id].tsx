import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../../lib/api";
import Button from "../../components/Button";
import TimesheetSummary from "../../components/TimesheetSummary";
import { EmptyState, LoadingView } from "../../components/Feedback";
import { colors, GUTTER, space } from "../../theme";

export default function TimesheetDetailScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();

    const [timesheet, setTimesheet] = useState<any>(null);
    const [task, setTask] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                // Call the dedicated timesheet-by-ID endpoint instead of scanning the task list.
                // This works regardless of which paginated page the parent task lives on.
                const res = await fetchWithAuth(`/api/mobile/timesheets/${id}`);
                const json = (await res.json()) as any;

                if (json.success) {
                    setTimesheet(json.timesheet);
                    setTask(json.task);
                }
            } catch (err) {
                console.error("Failed to load timesheet details", err);
            } finally {
                setLoading(false);
            }
        };

        fetchData();
    }, [id]);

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
                    title="Timesheet not found"
                    message="We couldn't find this timesheet record."
                    action={<Button label="Go back" variant="secondary" size="md" onPress={() => router.back()} />}
                />
            </View>
        );
    }

    return (
        <View style={styles.screen}>
            <ScrollView contentContainerStyle={styles.content}>
                <TimesheetSummary taskName={task?.name} timesheet={timesheet} />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    centered: { justifyContent: 'center' },
    content: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: space.huge },
});
