import { StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import AppText from './AppText';
import Card from './Card';
import DateBlock from './DateBlock';
import Pill, { type Tone } from './Pill';
import { colors, space } from '../theme';
import { dayFromStamp, daysFromToday, formatDate, formatDay, formatTimeRange, shiftPlace, shiftWindow } from '../lib/format';

type IconName = React.ComponentProps<typeof MaterialCommunityIcons>['name'];

/** The label and colour for a task status code from the API. */
export function shiftStatus(status: string): { label: string; tone: Tone; icon?: IconName; dot?: boolean } {
  switch (status) {
    case '1': return { label: 'Not started', tone: 'neutral' };
    case '2': return { label: 'Awaiting feedback', tone: 'brand' };
    case '3': return { label: 'Testing', tone: 'neutral' };
    case '4': return { label: 'In progress', tone: 'success', dot: true };
    case '5': return { label: 'Complete', tone: 'success', icon: 'check' };
    default: return { label: 'Unknown', tone: 'neutral' };
  }
}

/** When a finished shift was completed: its finish date, else its last clock-out. */
function completedOn(item: any): Date | null {
  if (item.datefinished) return dayFromStamp(item.datefinished);
  if (item.timesheets && item.timesheets.length > 0) {
    const maxEnd = Math.max(...item.timesheets.map((ts: any) => parseInt(ts.end_time || '0', 10)));
    if (maxEnd > 0) return new Date(maxEnd * 1000);
  }
  return null;
}

/** How soon the shift is, in words, and how strongly to show it. Null when the date tile already says it all. */
function whenLabel(item: any, date: Date | null): { text: string; tone: Tone } | null {
  if (item.status === '5') {
    const done = completedOn(item);
    return { text: done ? `Completed ${formatDate(done)}` : 'Completed', tone: 'neutral' };
  }
  if (!date) return { text: 'No date', tone: 'neutral' };
  const days = daysFromToday(date);
  if (days === 0) return { text: 'Today', tone: 'brand' };
  if (days === 1) return { text: 'Tomorrow', tone: 'warning' };
  if (days > 1 && days <= 3) return { text: `In ${days} days`, tone: 'warning' };
  if (days < 0) return { text: 'Past due', tone: 'danger' };
  return null;
}

const PRIORITY: Record<string, string> = { '3': 'High priority', '4': 'Urgent' };

/** One shift in the list. */
export default function ShiftCard({ item, onPress }: { item: any; onPress: () => void }) {
  const status = shiftStatus(item.status);
  const date = dayFromStamp(item.startdate);
  const days = date ? daysFromToday(date) : null;
  const done = item.status === '5';
  const when = whenLabel(item, date);
  const window = done ? null : shiftWindow(item);
  const place = shiftPlace(item);
  const priority = done ? undefined : PRIORITY[String(item.priority)];

  return (
    <Card
      onPress={onPress}
      style={styles.card}
      accessibilityLabel={[item.name, when?.text ?? (date ? formatDay(date) : ''), status.label].filter(Boolean).join(', ')}
    >
      <View style={styles.top}>
        <DateBlock date={date} emphasis={done ? 'done' : days === 0 ? 'today' : days !== null && days < 0 ? 'late' : 'none'} />
        <View style={styles.body}>
          <AppText variant="subheading" numberOfLines={2} style={styles.title}>
            {item.name}
          </AppText>
          {item.project_data ? (
            <AppText variant="callout" color="textSecondary" numberOfLines={1}>
              {item.project_data.name || 'Unknown project'}
            </AppText>
          ) : null}
          {place ? (
            <View style={styles.place}>
              <MaterialCommunityIcons name="map-marker-outline" size={15} color={colors.textMuted} />
              <AppText variant="caption" color="textMuted" numberOfLines={1} style={styles.shrink}>
                {place}
              </AppText>
            </View>
          ) : null}
        </View>
        <MaterialCommunityIcons name="chevron-right" size={24} color={colors.brand} />
      </View>

      <View style={styles.footer}>
        {when ? <Pill label={when.text} tone={when.tone} /> : null}
        {priority ? <Pill label={priority} tone="warning" icon="flag-variant" /> : null}
        <AppText variant="caption" color="textSecondary" numberOfLines={1} align={when ? 'center' : 'left'} style={styles.time}>
          {window ? formatTimeRange(window.start, window.end) : ''}
        </AppText>
        <Pill label={status.label} tone={status.tone} icon={status.icon} dot={status.dot} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  body: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '700' },
  place: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 2 },
  shrink: { flexShrink: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    marginTop: space.md,
    paddingTop: space.md,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  time: { flex: 1, minWidth: 0 },
});
