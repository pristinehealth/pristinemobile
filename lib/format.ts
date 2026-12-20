/**
 * Display helpers shared by the screens: reading the timestamps the API
 * sends and turning dates into the short labels the app shows.
 */

/** A timestamp from the API as a Date. It is either unix seconds as digits or 'YYYY-MM-DD HH:mm:ss'. */
export function stampToDate(value: unknown): Date {
  const text = String(value);
  return /^\d+$/.test(text) ? new Date(parseInt(text, 10) * 1000) : new Date(text.replace(' ', 'T'));
}

/** The date part of 'YYYY-MM-DD HH:mm:ss' as a local Date at midday, or null when there is none. */
export function dayFromStamp(value: unknown): Date | null {
  if (!value || value === '0000-00-00') return null;
  const parts = String(value).split(/[ \-T:]/);
  const date = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 12, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Whole days from today to `date`: 0 today, 1 tomorrow, negative in the past. */
export function daysFromToday(date: Date): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export const formatTime = (date: Date) => date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

export const formatTimeRange = (start: Date, end: Date) => `${formatTime(start)} – ${formatTime(end)}`;

/** 'Sat, Dec 19' */
export const formatDay = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

/** 'Saturday, December 19' */
export const formatLongDay = (date: Date) => date.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' });

/** 'Dec 19, 2026' */
export const formatDate = (date: Date) => date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });

/** Hours between two moments, to two decimals, as the timesheets report them. */
export const hoursBetween = (start: Date, end: Date) => ((end.getTime() - start.getTime()) / (1000 * 3600)).toFixed(2);

/** The scheduled start and end of a shift, when the server sends them. */
export function shiftWindow(task: any): { start: Date; end: Date } | null {
  const fields: any[] = task?.customfields || [];
  const read = (name: string) => {
    const field = fields.find((f) => String(f.label ?? '').toLowerCase() === name);
    const date = field?.value ? new Date(String(field.value).replace(' ', 'T')) : null;
    return date && !Number.isNaN(date.getTime()) ? date : null;
  };
  const start = read('shift start');
  const end = read('shift end');
  return start && end ? { start, end } : null;
}

/** 'Street, City' for the place a shift happens, or '' when unknown. */
export function shiftPlace(task: any): string {
  const project = task?.project_data;
  if (!project?.extracted_address) return '';
  return project.extracted_city ? `${project.extracted_address}, ${project.extracted_city}` : project.extracted_address;
}

/** Up to two initials for an avatar. */
export function initials(first?: string, last?: string): string {
  const letters = `${first?.trim().charAt(0) ?? ''}${last?.trim().charAt(0) ?? ''}`.toUpperCase();
  return letters || 'S';
}
