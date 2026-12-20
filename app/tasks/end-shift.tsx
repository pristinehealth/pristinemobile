import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { fetchWithAuth } from "../../lib/api";
import { stopGuardAt, timesheetStartUnix, useStopGuard } from "../../lib/stopGuard";
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from "../../components/AppText";
import Button from "../../components/Button";
import Card from "../../components/Card";
import Field from "../../components/Field";
import SignatureField from "../../components/SignatureField";
import { LoadingView } from "../../components/Feedback";
import { SectionLabel } from "../../components/Layout";
import { colors, GUTTER, radius, space, TOUCH } from "../../theme";
import * as Location from 'expo-location';

// Haversine distance in meters
function getDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const R = 6371e3;
    const rad = Math.PI / 180;
    const dLat = (lat2 - lat1) * rad;
    const dLon = (lon2 - lon1) * rad;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const clinicalQuestions = [
    { id: 'q1', section: 'General Observations', text: "Client's overall mood and demeanor.", type: 'text' },
    { id: 'q2', section: 'General Observations', text: "Any noticeable changes in behavior or health status.", type: 'text' },
    { id: 'q3', section: 'General Observations', text: "Level of cooperation and engagement.", type: 'text' },

    { id: 'q4', section: 'Activities and Assistance', text: "Morning routine assistance (e.g., dressing, grooming, toileting).", type: 'text' },
    { id: 'q5', section: 'Activities and Assistance', text: "Meal preparation and feeding (Breakfast, Lunch, Dinner).", type: 'text' },
    { id: 'q6', section: 'Activities and Assistance', text: "Medication administration and any observed side effects.", type: 'text' },
    { id: 'q7', section: 'Activities and Assistance', text: "Engagement in recreational activities.", type: 'text' },

    { id: 'q8', section: 'Health and Vital Signs', text: "Record vital signs (e.g., blood pressure, heart rate, temperature).", type: 'text' },
    { id: 'q9', section: 'Health and Vital Signs', text: "Any signs of pain or discomfort reported by the client.", type: 'text' },

    { id: 'q10', section: 'Safety and Environment', text: "Ensure the home environment is safe and free of hazards.", type: 'text' },
    { id: 'q11', section: 'Safety and Environment', text: "Any equipment malfunctions or issues (e.g., wheelchair, lift).", type: 'boolean_explain' },
    { id: 'q12', section: 'Safety and Environment', text: "Notable changes in home cleanliness or organization.", type: 'boolean_explain' },

    { id: 'q13', section: 'Team Communication', text: "Any updates provided to the family or healthcare professionals.", type: 'boolean_explain' },
    { id: 'q14', section: 'Team Communication', text: "Any concerns or requests from the client or family.", type: 'boolean_explain' },

    { id: 'q15', section: 'Plans for Next Shift', text: "Any specific instructions or preferences for the next caregiver.", type: 'boolean_explain' },
    { id: 'q16', section: 'Plans for Next Shift', text: "Upcoming appointments or activities.", type: 'boolean_explain' },
    { id: 'q17', section: 'Plans for Next Shift', text: "Any anticipated changes in the care plan.", type: 'boolean_explain' },
];

/** One of the two answers to a yes/no question. */
function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
    return (
        <Pressable
            onPress={onPress}
            accessibilityRole="radio"
            accessibilityState={{ selected }}
            style={({ pressed }) => [styles.choice, selected && styles.choiceSelected, pressed && !selected && styles.choicePressed]}
        >
            <MaterialCommunityIcons
                name={selected ? "radiobox-marked" : "radiobox-blank"}
                size={20}
                color={selected ? colors.brand : colors.textDisabled}
            />
            <AppText variant="calloutStrong" color={selected ? 'brand' : 'textSecondary'}>
                {label}
            </AppText>
        </Pressable>
    );
}

export default function EndShiftScreen() {
    const { id } = useLocalSearchParams();
    const router = useRouter();

    const [task, setTask] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // State for Checklists and Notes
    const [checklistState, setChecklistState] = useState<Record<string, boolean>>({});
    // Answers typed for checklist items that ask for text instead of a tick (item.type === 'text').
    const [checklistText, setChecklistText] = useState<Record<string, string>>({});
    const [dailyNote, setDailyNote] = useState("");

    // State for Clinical Questionnaire
    const [qAnswers, setQAnswers] = useState<Record<string, string>>({});
    const [qBools, setQBools] = useState<Record<string, 'No' | 'Other' | null>>({});

    // State for Signatures
    const [customerSignature, setCustomerSignature] = useState<string | null>(null);
    const [staffSignature, setStaffSignature] = useState<string | null>(null);

    // Off-site clock-out enforcement
    const [offSiteReason, setOffSiteReason] = useState("");
    const [isOutsideFacility, setIsOutsideFacility] = useState(false);
    const [locationChecked, setLocationChecked] = useState(false);

    // 15-minute minimum guard
    const activeTs = task?.timesheets?.find((ts: any) => ts.end_time === null || ts.end_time === '0' || ts.end_time === '');
    const activeStartTime = timesheetStartUnix(activeTs?.start_time);
    // Keeps the wait current, so the submit button unlocks on its own.
    const stopGuard = useStopGuard(activeStartTime);
    const canSubmit = stopGuard.canStop;

    useEffect(() => {
        const fetchTask = async () => {
            try {
                const res = await fetchWithAuth(`/api/mobile/tasks/${id}`);
                const json = (await res.json()) as any;
                if (json.success && json.data) {
                    const foundTask = json.data;
                    setTask(foundTask);

                    if (foundTask && foundTask.checklist_items) {
                        const defaultState: Record<string, boolean> = {};
                        const defaultText: Record<string, string> = {};
                        foundTask.checklist_items.forEach((item: any) => {
                            defaultState[item.id] = (item.finished === "1");
                            // An answer already on the shift (an earlier visit's) is shown, ready to be corrected.
                            if (item.type === 'text') defaultText[item.id] = typeof item.answer === 'string' ? item.answer : '';
                        });
                        setChecklistState(defaultState);
                        setChecklistText(defaultText);
                    }
                }
            } catch (err) {
                console.error("Failed to load task for end shift", err);
            } finally {
                setLoading(false);
            }
        };
        fetchTask();
    }, [id]);

    // Check GPS position vs facility on mount (non-blocking)
    useEffect(() => {
        const checkLocation = async () => {
            if (!task) return;
            const customFields = task.project_data?.customfields || [];
            const latField = customFields.find((f: any) => f.label?.toLowerCase().includes('latitude'));
            const lngField = customFields.find((f: any) => f.label?.toLowerCase().includes('longitude'));
            const radiusField = customFields.find((f: any) => f.label?.toLowerCase().includes('radius'));
            const targetLat = latField?.value ? parseFloat(latField.value) : null;
            const targetLng = lngField?.value ? parseFloat(lngField.value) : null;
            const allowedRadius = radiusField && !isNaN(parseFloat(radiusField.value)) ? parseFloat(radiusField.value) : 20;

            if (!targetLat || !targetLng) { setLocationChecked(true); return; }

            const { status } = await Location.requestForegroundPermissionsAsync();
            if (status !== 'granted') { setLocationChecked(true); return; }

            let loc = await Location.getLastKnownPositionAsync();
            if (!loc) loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low });
            if (!loc) { setLocationChecked(true); return; }

            const dist = getDistance(loc.coords.latitude, loc.coords.longitude, targetLat, targetLng);
            setIsOutsideFacility(dist > allowedRadius);
            setLocationChecked(true);
        };
        checkLocation();
    }, [task]);

    const toggleChecklist = (itemId: string) => {
        setChecklistState(prev => ({
            ...prev,
            [itemId]: !prev[itemId]
        }));
    };

    const handleCompleteShift = async () => {
        if (!task) {
            Alert.alert("Error", "Shift data could not be loaded. Please go back and try again.");
            return;
        }

        // Validation pass
        let missing = false;
        clinicalQuestions.forEach(q => {
            if (q.type === 'text') {
                if (!qAnswers[q.id] || qAnswers[q.id].trim() === "") missing = true;
            } else {
                if (!qBools[q.id]) missing = true;
                if (qBools[q.id] === 'Other' && (!qAnswers[q.id] || qAnswers[q.id].trim() === "")) missing = true;
            }
        });

        if (missing) {
            Alert.alert("Incomplete Report", "Please answer all required clinical questions and provide explanations where 'Other/Yes' is selected.");
            return;
        }

        if (isOutsideFacility && offSiteReason.trim() === '') {
            Alert.alert("Off-Site Clock-Out", "You are outside the facility. Please provide a reason for clocking out from this location.");
            return;
        }

        if (!customerSignature) {
            Alert.alert("Signature Required", "Please collect the client's signature before submitting.");
            return;
        }

        if (!staffSignature) {
            Alert.alert("Signature Required", "Please provide your caregiver signature before submitting.");
            return;
        }

        // 15-minute minimum enforcement
        // Checked against the clock at the moment of the tap, not the last render.
        const guard = stopGuardAt(activeStartTime);
        if (!guard.canStop) {
            Alert.alert("Too Early", `You cannot stop the shift until at least 15 minutes have elapsed. Please wait ${guard.remainingLabel} more.`);
            return;
        }

        try {
            setSubmitting(true);

            // Compile questionnaire array
            const questionnairePayload = clinicalQuestions.map(q => {
                let ans = "";
                if (q.type === 'text') {
                    ans = qAnswers[q.id];
                } else {
                    if (qBools[q.id] === 'No') ans = "No Issues / None";
                    else ans = `Yes/Reported - ${qAnswers[q.id]}`;
                }
                return { question: q.text, answer: ans };
            });

            const offSiteNote = isOutsideFacility
                ? `[OFF-SITE CLOCK-OUT] Reason: ${offSiteReason.trim()}\n\n`
                : '';

            const payload = {
                task_id: id,
                action: 'stop',
                note: `${offSiteNote}${dailyNote}`,
                checklist_items: task.checklist_items?.map((item: any) => {
                    if (item.type !== 'text') return { id: item.id, description: item.description, finished: checklistState[item.id] ? "1" : "0" };
                    // A text item counts as done once something is written.
                    const answer = (checklistText[item.id] || '').trim();
                    return { id: item.id, description: item.description, type: 'text', answer, finished: answer ? "1" : "0" };
                }) || [],
                questionnaire: questionnairePayload,
                customer_signature: customerSignature,
                staff_signature: staffSignature
            };

            const res = await fetchWithAuth("/api/mobile/timesheets/action", {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            const json = (await res.json()) as any;
            if (res.ok && json.success) {
                Alert.alert("Shift Completed", "Timesheet successfully submitted and sent to the administrator for review.");
                router.replace('/(tabs)');
            } else {
                throw new Error(json.error || "Failed to complete shift");
            }
        } catch (error: any) {
            Alert.alert("Error", error.message);
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <View style={styles.screen}>
                <LoadingView />
            </View>
        );
    }

    // Grouping questions for rendering
    const sections = Array.from(new Set(clinicalQuestions.map(curr => curr.section)));

    // How much of the report is filled in, by the same rules the submit check uses.
    const answered = clinicalQuestions.filter(q => {
        const text = (qAnswers[q.id] || '').trim() !== '';
        if (q.type === 'text') return text;
        return qBools[q.id] === 'No' || (qBools[q.id] === 'Other' && text);
    }).length;
    const total = clinicalQuestions.length;

    return (
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.screen}>
            <ScrollView
                contentContainerStyle={styles.content}
                keyboardShouldPersistTaps="handled"
                automaticallyAdjustKeyboardInsets={Platform.OS === 'ios'}
            >

                <View style={styles.intro}>
                    <AppText variant="title" accessibilityRole="header">
                        Shift wrap-up
                    </AppText>
                    <AppText variant="callout" color="textSecondary">
                        Complete the care report, checklist and signatures to close out this shift. Every question needs an answer.
                    </AppText>
                </View>

                <Card style={styles.progress}>
                    <View style={styles.progressText}>
                        <AppText variant="calloutStrong">Care report</AppText>
                        <AppText variant="callout" color="textMuted">
                            {answered} of {total} answered
                        </AppText>
                    </View>
                    <View style={styles.track} accessibilityRole="progressbar" accessibilityValue={{ min: 0, max: total, now: answered }}>
                        <View style={[styles.trackFill, { width: `${(answered / total) * 100}%` }, answered === total && styles.trackDone]} />
                    </View>
                </Card>

                {/* Checklist Section */}
                {task?.checklist_items && task.checklist_items.length > 0 && (
                    <>
                        <SectionLabel>Task checklist</SectionLabel>
                        <Card padding={0} style={styles.group}>
                            {task.checklist_items.map((item: any, idx: number) => {
                                const isChecked = checklistState[item.id] === true;
                                // An item that asks for a written answer: a text box under its wording.
                                if (item.type === 'text') {
                                    return (
                                        <View key={`cl-${item.id}`} style={[styles.question, idx > 0 && styles.divider]}>
                                            <AppText variant="calloutStrong">{item.description}</AppText>
                                            <Field
                                                multiline
                                                placeholder="Write your answer…"
                                                accessibilityLabel={item.description}
                                                maxLength={2000}
                                                value={checklistText[item.id] || ''}
                                                onChangeText={txt => setChecklistText(prev => ({ ...prev, [item.id]: txt }))}
                                            />
                                        </View>
                                    );
                                }
                                return (
                                    <Pressable
                                        key={`cl-${item.id}`}
                                        onPress={() => toggleChecklist(item.id)}
                                        accessibilityRole="checkbox"
                                        accessibilityState={{ checked: isChecked }}
                                        style={({ pressed }) => [styles.checkRow, idx > 0 && styles.divider, pressed && styles.rowPressed]}
                                    >
                                        <MaterialCommunityIcons
                                            name={isChecked ? "checkbox-marked-circle" : "checkbox-blank-circle-outline"}
                                            size={26}
                                            color={isChecked ? colors.success : colors.borderStrong}
                                        />
                                        <AppText variant="body" color={isChecked ? 'textMuted' : 'text'} style={styles.flex}>
                                            {item.description}
                                        </AppText>
                                    </Pressable>
                                )
                            })}
                        </Card>
                    </>
                )}

                {/* Questionnaire Section */}
                {sections.map(sec => (
                    <View key={sec}>
                        <SectionLabel>{sec}</SectionLabel>
                        <Card padding={0} style={styles.group}>
                            {clinicalQuestions.filter(q => q.section === sec).map((q, idx) => (
                                <View key={q.id} style={[styles.question, idx > 0 && styles.divider]}>
                                    <AppText variant="calloutStrong">{q.text}</AppText>

                                    {q.type === 'text' ? (
                                        <Field
                                            multiline
                                            placeholder="Enter details…"
                                            accessibilityLabel={q.text}
                                            value={qAnswers[q.id] || ''}
                                            onChangeText={txt => setQAnswers(prev => ({ ...prev, [q.id]: txt }))}
                                        />
                                    ) : (
                                        <>
                                            <View style={styles.choices} accessibilityRole="radiogroup">
                                                <Choice
                                                    label="No / None"
                                                    selected={qBools[q.id] === 'No'}
                                                    onPress={() => setQBools(prev => ({ ...prev, [q.id]: 'No' }))}
                                                />
                                                <Choice
                                                    label="Yes / Other"
                                                    selected={qBools[q.id] === 'Other'}
                                                    onPress={() => setQBools(prev => ({ ...prev, [q.id]: 'Other' }))}
                                                />
                                            </View>
                                            {qBools[q.id] === 'Other' && (
                                                <Field
                                                    multiline
                                                    minHeight={56}
                                                    placeholder="Please explain in detail…"
                                                    accessibilityLabel={`Explain: ${q.text}`}
                                                    value={qAnswers[q.id] || ''}
                                                    onChangeText={txt => setQAnswers(prev => ({ ...prev, [q.id]: txt }))}
                                                />
                                            )}
                                        </>
                                    )}
                                </View>
                            ))}
                        </Card>
                    </View>
                ))}

                {/* Off-Site Clock-Out Warning */}
                {locationChecked && isOutsideFacility && (
                    <View style={styles.offSite}>
                        <View style={styles.offSiteTitle}>
                            <MaterialCommunityIcons name="map-marker-alert-outline" size={22} color={colors.dangerText} />
                            <AppText variant="subheading" color="dangerText" style={styles.flex}>
                                You are away from the facility
                            </AppText>
                        </View>
                        <AppText variant="callout" color="dangerText">
                            Your location is outside the facility&apos;s approved zone. A reason is required to complete your clock-out.
                        </AppText>
                        <Field
                            multiline
                            tone="danger"
                            placeholder="Why are you clocking out away from the facility? (required)"
                            accessibilityLabel="Reason for clocking out away from the facility"
                            value={offSiteReason}
                            onChangeText={setOffSiteReason}
                        />
                    </View>
                )}

                {/* Daily Note Area */}
                <SectionLabel>Additional notes</SectionLabel>
                <Field
                    multiline
                    minHeight={110}
                    placeholder="Any other issues, observations, or summary points…"
                    accessibilityLabel="Additional notes"
                    value={dailyNote}
                    onChangeText={setDailyNote}
                />

                {/* Signatures Area */}
                <SectionLabel>Signatures</SectionLabel>
                <SignatureField label="Client signature" value={customerSignature} onChange={setCustomerSignature} />
                <SignatureField label="Caregiver signature" value={staffSignature} onChange={setStaffSignature} />

                {/* Complete Button */}
                <Button
                    label={canSubmit ? "Submit & end shift" : `Wait ${stopGuard.remainingLabel}`}
                    icon={canSubmit ? "check-circle-outline" : "timer-sand"}
                    onPress={handleCompleteShift}
                    loading={submitting}
                    loadingLabel="Submitting…"
                    disabled={submitting || !canSubmit}
                    style={styles.submit}
                />

            </ScrollView>
        </KeyboardAvoidingView >
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.bg },
    flex: { flex: 1 },
    content: { paddingHorizontal: GUTTER, paddingTop: space.sm, paddingBottom: 120 },
    intro: { gap: space.sm, marginBottom: space.lg },
    progress: { gap: space.md },
    progressText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceMuted, overflow: 'hidden' },
    trackFill: { height: '100%', borderRadius: 4, backgroundColor: colors.brand },
    trackDone: { backgroundColor: colors.success },
    group: { overflow: 'hidden' },
    divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
    checkRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: TOUCH + 8, paddingHorizontal: space.lg, paddingVertical: space.md },
    rowPressed: { backgroundColor: colors.surfaceMuted },
    question: { padding: space.lg, gap: space.md },
    choices: { flexDirection: 'row', gap: space.sm },
    choice: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: space.sm,
        minHeight: TOUCH,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.border,
        backgroundColor: colors.surface,
    },
    choiceSelected: { borderColor: colors.brand, backgroundColor: colors.brandSoft },
    choicePressed: { backgroundColor: colors.surfaceMuted },
    offSite: {
        marginTop: space.xxl,
        padding: space.lg,
        gap: space.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.dangerBorder,
        backgroundColor: colors.dangerSoft,
    },
    offSiteTitle: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
    submit: { marginTop: space.xxl },
});
