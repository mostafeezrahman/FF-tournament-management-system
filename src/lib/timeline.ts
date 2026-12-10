import type { Locale } from './i18n';
import type { TimelineCategory, TimelineEvent, TimelineStatus } from './types';

export const TIMELINE_CATEGORIES: TimelineCategory[] = [
  'registration',
  'payment',
  'team',
  'match',
  'results',
  'other',
];

export const TIMELINE_STATUSES: TimelineStatus[] = ['done', 'live', 'upcoming', 'cancelled'];

/** Auto events without an end stay "live" for this long after they start. */
export const DEFAULT_LIVE_WINDOW_MS = 2 * 60 * 60 * 1000;

export function parseTimelineDate(value?: string | null): number {
  if (!value) return Number.NaN;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

export function getTimelineStatus(
  event: Pick<TimelineEvent, 'startAt' | 'endAt' | 'statusMode' | 'manualStatus'>,
  nowMs: number,
  liveWindowMs = DEFAULT_LIVE_WINDOW_MS
): TimelineStatus {
  if (event.statusMode === 'manual' && event.manualStatus) {
    return event.manualStatus;
  }

  const start = parseTimelineDate(event.startAt);
  if (!Number.isFinite(start)) return 'upcoming';

  const end = parseTimelineDate(event.endAt);
  const effectiveEnd = Number.isFinite(end) && end > start ? end : start + liveWindowMs;

  if (nowMs < start) return 'upcoming';
  if (nowMs <= effectiveEnd) return 'live';
  return 'done';
}

export function sortTimelineEvents(events: TimelineEvent[]): TimelineEvent[] {
  return [...events].sort((first, second) => {
    const order = Number(first.sortOrder || 0) - Number(second.sortOrder || 0);
    if (order !== 0) return order;
    return parseTimelineDate(first.startAt) - parseTimelineDate(second.startAt);
  });
}

export function getVisibleTimelineEvents(events?: TimelineEvent[] | null): TimelineEvent[] {
  return sortTimelineEvents((events || []).filter((event) => event && event.isVisible !== false));
}

/**
 * The next event the public countdown should point at: the earliest visible,
 * non-cancelled deadline that has not started yet.
 */
export function getNextUpcomingEvent(
  events: TimelineEvent[],
  nowMs: number
): TimelineEvent | undefined {
  return events
    .filter((event) => {
      if (event.statusMode === 'manual' && event.manualStatus === 'done') return false;
      if (event.statusMode === 'manual' && event.manualStatus === 'cancelled') return false;
      if (event.statusMode === 'manual' && event.manualStatus === 'live') return false;
      return parseTimelineDate(event.startAt) > nowMs;
    })
    .sort((first, second) => parseTimelineDate(first.startAt) - parseTimelineDate(second.startAt))[0];
}

export function formatDhakaDate(value?: string | null, locale: Locale = 'en'): string {
  const date = new Date(value || '');
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Dhaka',
  }).format(date);
}

export function formatDhakaTime(value?: string | null, locale: Locale = 'en'): string {
  const date = new Date(value || '');
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale === 'bn' ? 'bn-BD' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Dhaka',
  }).format(date);
}

export function formatDhakaDateTime(value?: string | null, locale: Locale = 'en'): string {
  const date = formatDhakaDate(value, locale);
  const time = formatDhakaTime(value, locale);
  return [date, time].filter(Boolean).join(' • ');
}

/** Converts any valid instant to a value accepted by <input type="datetime-local"> in Dhaka time. */
export function toDhakaInput(value?: string | null): string {
  const parsed = parseTimelineDate(value);
  if (!Number.isFinite(parsed)) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(parsed));
  const part = (type: string) => parts.find((item) => item.type === type)?.value || '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** Treats datetime-local input as Asia/Dhaka (UTC+6) and returns an ISO timestamp. */
export function fromDhakaInput(value?: string | null): string {
  return value ? `${value}:00+06:00` : '';
}

export function timelineInstantIsEqual(first?: string | null, second?: string | null): boolean {
  const firstMs = parseTimelineDate(first);
  const secondMs = parseTimelineDate(second);
  return Number.isFinite(firstMs) && Number.isFinite(secondMs) && firstMs === secondMs;
}

export function categoryLabel(category: TimelineCategory): string {
  switch (category) {
    case 'registration':
      return 'Registration';
    case 'payment':
      return 'Payment';
    case 'team':
      return 'Team';
    case 'match':
      return 'Match';
    case 'results':
      return 'Results';
    default:
      return 'Other';
  }
}

export function getTimelineStatusLabel(status: TimelineStatus): string {
  switch (status) {
    case 'done':
      return 'DONE';
    case 'live':
      return 'LIVE NOW';
    case 'cancelled':
      return 'CANCELLED';
    default:
      return 'UPCOMING';
  }
}
