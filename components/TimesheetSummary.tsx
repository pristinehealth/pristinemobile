import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';
import Card from './Card';
import { Notice } from './Feedback';
import { CardHeading, IconTile } from './Layout';
import { colors, space } from '../theme';
import { formatLongDay, formatTimeRange, hoursBetween, stampToDate } from '../lib/format';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];
type Look = { icon: IconName; tint: string; bg: string };

const OFF_SITE = /^\[OFF-SITE CLOCK-OUT\]\s*(?:Reason:\s*)?/;
const SECTION: Record<string, { title: string; icon: IconName }> = {
  'Shift Notes:': { title: 'Shift Notes', icon: 'note-text-outline' },
  '--- CLINICAL Q&A ---': { title: 'Care Report', icon: 'heart-pulse' },
  'Checklist Items:': { title: 'Checklist', icon: 'format-list-checks' },
};

const LOOKS = {
  violet: { tint: colors.violet, bg: colors.violetSoft },
  green: { tint: colors.success, bg: colors.successSoft },
  blue: { tint: colors.brand, bg: colors.brandSoft },
  orange: { tint: colors.warning, bg: colors.accentSoft },
} as const;

/** An icon for a care-report question, chosen from words in it; a plain one when none match. */
const QUESTION_LOOKS: [RegExp, Look][] = [
  [/mood|demeanor/i, { icon: 'emoticon-happy-outline', ...LOOKS.violet }],
  [/medication|side effect/i, { icon: 'pill', ...LOOKS.violet }],
  [/behavio|health status|vital|pain/i, { icon: 'pulse', ...LOOKS.green }],
  [/cooperation|engagement|social|activit/i, { icon: 'account-group-outline', ...LOOKS.blue }],
  [/meal|feeding|breakfast|lunch|dinner|fluid|hydration/i, { icon: 'silverware-fork-knife', ...LOOKS.orange }],
  [/routine|dressing|grooming|toilet|bath|hygiene/i, { icon: 'shower-head', ...LOOKS.blue }],
  [/mobility|transfer|walk|fall|safety/i, { icon: 'walk', ...LOOKS.green }],
  [/sleep|rest|bedtime/i, { icon: 'bed-outline', ...LOOKS.violet }],
  [/incident|concern|follow.?up|notif/i, { icon: 'alert-circle-outline', ...LOOKS.orange }],
];
const questionLook = (question: string): Look =>
  QUESTION_LOOKS.find(([words]) => words.test(question))?.[1] ?? { icon: 'clipboard-text-outline', ...LOOKS.blue };

type Part =
  | { kind: 'section'; title: string; icon: IconName }
  | { kind: 'qa'; question: string; answer: string }
  | { kind: 'check'; label: string; done: boolean }
  | { kind: 'offsite'; reason: string }
  | { kind: 'text'; text: string };

/**
 * The note saved with a timesheet is one block of text: shift notes, the
 * care-report questions and answers, and the checklist. This reads it into
 * parts; any line it does not recognise is kept as written.
 */
function readNote(note: string): Part[] {
  const parts: Part[] = [];
  for (const line of note.split('\n').map((l) => l.trim()).filter(Boolean)) {
    const last = parts[parts.length - 1];
    const check = line.match(/^\[(X| )\]\s*(.*)$/);
    if (SECTION[line]) parts.push({ kind: 'section', ...SECTION[line] });
    else if (OFF_SITE.test(line)) parts.push({ kind: 'offsite', reason: line.replace(OFF_SITE, '') });
    else if (line.startsWith('Q: ')) parts.push({ kind: 'qa', question: line.slice(3), answer: '' });
    else if (line.startsWith('A: ') && last?.kind === 'qa' && !last.answer) last.answer = line.slice(3);
    else if (check) parts.push({ kind: 'check', label: check[2], done: check[1] === 'X' });
    else parts.push({ kind: 'text', text: line.startsWith('A: ') ? line.slice(3) : line });
  }
  return parts;
}

function ShiftNote({ note }: { note: string }) {
  const parts = readNote(note);
  return (
    <View>
      {parts.map((part, i) => {
        const divider = i > 0 && (part.kind === 'section' || part.kind === 'qa') ? styles.divider : null;
        switch (part.kind) {
          case 'section':
            return (
              <View key={i} style={[styles.section, divider]}>
                <MaterialCommunityIcons name={part.icon} size={20} color={colors.brand} />
                <AppText variant="subheading" accessibilityRole="header">
                  {part.title}
                </AppText>
              </View>
            );
          case 'qa': {
            const look = questionLook(part.question);
            return (
              <View key={i} style={[styles.qa, divider]}>
                <IconTile icon={look.icon} tint={look.tint} bg={look.bg} size={36} />
                <View style={styles.flex}>
                  <AppText variant="calloutStrong">{part.question}</AppText>
                  <AppText variant="callout" color="textSecondary">
                    {part.answer || 'No answer'}
                  </AppText>
                </View>
              </View>
            );
          }
          case 'check':
            return (
              <View key={i} style={styles.check} accessibilityLabel={`${part.label}: ${part.done ? 'done' : 'not done'}`}>
                <MaterialCommunityIcons
                  name={part.done ? 'checkbox-marked-circle' : 'checkbox-blank-circle-outline'}
                  size={20}
                  color={part.done ? colors.success : colors.borderStrong}
                />
                <AppText variant="callout" color={part.done ? 'text' : 'textMuted'} style={styles.flex}>
                  {part.label}
                </AppText>
              </View>
            );
          case 'offsite':
            return (
              <View key={i} style={styles.offsite}>
                <Notice tone="warning" icon="map-marker-alert-outline">
                  Clocked out away from the facility: {part.reason}
                </Notice>
              </View>
            );
          default:
            return (
              <AppText key={i} variant="callout" color="textSecondary" style={styles.paragraph}>
                {part.text}
              </AppText>
            );
        }
      })}
    </View>
  );
}

type Props = {
  taskName?: string;
  timesheet: any;
  /** A shift opened from the completed list: dated by when it ended. */
  completed?: boolean;
};

/** The body of a finished shift: what, when, how long, and what was recorded. */
export default function TimesheetSummary({ taskName, timesheet, completed = false }: Props) {
  const start = stampToDate(timesheet.start_time);
  const end = stampToDate(timesheet.end_time);

  return (
    <>
      <View style={styles.summary}>
        <View style={styles.done} accessibilityLabel="Complete">
          <MaterialCommunityIcons name="check" size={18} color={colors.onDark} />
        </View>
        <View style={styles.flex}>
          <AppText variant="title" accessibilityRole="header">
            {taskName || 'Unknown shift'}
          </AppText>
          <AppText variant="body" color="textSecondary">
            {formatLongDay(completed ? end : start)}
          </AppText>
        </View>
      </View>

      <Card style={styles.stats}>
        <View style={styles.stat}>
          <MaterialCommunityIcons name="clock-outline" size={22} color={colors.brand} />
          <View style={styles.flex}>
            <AppText variant="caption" color="textMuted">
              Duration
            </AppText>
            <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>
              {hoursBetween(start, end)} hours
            </AppText>
          </View>
        </View>
        <View style={styles.statDivider} />
        <View style={[styles.stat, styles.statWide]}>
          <MaterialCommunityIcons name="calendar-clock-outline" size={22} color={colors.brand} />
          <View style={styles.flex}>
            <AppText variant="caption" color="textMuted">
              Time
            </AppText>
            <AppText variant="bodyStrong" numberOfLines={1} adjustsFontSizeToFit>
              {formatTimeRange(start, end)}
            </AppText>
          </View>
        </View>
      </Card>

      <CardHeading icon="clipboard-text-outline" title="Shift Record" style={styles.recordHeading} />
      <Card>
        {timesheet.note ? (
          <ShiftNote note={String(timesheet.note)} />
        ) : (
          <View style={styles.noNote}>
            <MaterialCommunityIcons name="note-text-outline" size={28} color={colors.textDisabled} />
            <AppText variant="callout" color="textMuted">
              No notes were provided for this shift.
            </AppText>
          </View>
        )}
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  summary: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md, marginBottom: space.xl },
  done: { width: 28, height: 28, borderRadius: 14, marginTop: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.success },
  stats: { flexDirection: 'row', alignItems: 'stretch', gap: space.md },
  stat: { flex: 4, flexDirection: 'row', alignItems: 'center', gap: space.sm },
  statWide: { flex: 5 },
  statDivider: { width: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
  recordHeading: { marginTop: space.xxl, marginBottom: space.md, paddingHorizontal: space.xs },
  section: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingBottom: space.xs },
  divider: { marginTop: space.md, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  qa: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  paragraph: { lineHeight: 23, paddingLeft: 28 },
  check: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingVertical: 4 },
  offsite: { marginTop: space.md },
  noNote: { alignItems: 'center', gap: space.sm, paddingVertical: space.xl },
});
