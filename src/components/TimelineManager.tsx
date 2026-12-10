'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarClock,
  CalendarPlus,
  Check,
  Clock3,
  Eye,
  EyeOff,
  GripVertical,
  LoaderCircle,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { TimelineCategory, TimelineEvent, TimelineStatus } from '@/lib/types';
import {
  formatDhakaDateTime,
  fromDhakaInput,
  getNextUpcomingEvent,
  getTimelineStatus,
  sortTimelineEvents,
  TIMELINE_CATEGORIES,
  TIMELINE_STATUSES,
  toDhakaInput,
} from '@/lib/timeline';

const statusLabels: Record<TimelineStatus, string> = {
  done: 'Done',
  live: 'Live now',
  upcoming: 'Upcoming',
  cancelled: 'Cancelled',
};

const categoryLabels: Record<TimelineCategory, string> = {
  registration: 'Registration',
  payment: 'Payment',
  team: 'Team',
  match: 'Match',
  results: 'Results',
  other: 'Other',
};

type SaveNotice = { tone: 'ok' | 'error'; text: string } | null;

interface EventForm {
  id: string;
  title: string;
  description: string;
  startAt: string;
  endAt: string;
  category: TimelineCategory;
  statusValue: 'auto' | TimelineStatus;
  isVisible: boolean;
}

const emptyForm: EventForm = {
  id: '',
  title: '',
  description: '',
  startAt: '',
  endAt: '',
  category: 'other',
  statusValue: 'auto',
  isVisible: true,
};

function parseEvents(raw: string): TimelineEvent[] {
  try {
    const parsed: unknown = JSON.parse(raw || '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
      .map((item, index) => {
        const category = TIMELINE_CATEGORIES.includes(item.category as TimelineCategory)
          ? (item.category as TimelineCategory)
          : 'other';
        const manualStatus = TIMELINE_STATUSES.includes(item.manualStatus as TimelineStatus)
          ? (item.manualStatus as TimelineStatus)
          : 'upcoming';
        const statusMode = item.statusMode === 'manual' ? 'manual' : 'auto';
        return {
          id: String(item.id || `event-${index + 1}`),
          title: String(item.title || ''),
          description: String(item.description || ''),
          startAt: String(item.startAt || ''),
          endAt: String(item.endAt || ''),
          category,
          statusMode,
          manualStatus,
          isVisible: item.isVisible !== false,
          sortOrder: Number.isFinite(Number(item.sortOrder)) ? Number(item.sortOrder) : index + 1,
          createdAt: String(item.createdAt || ''),
          updatedAt: String(item.updatedAt || ''),
        } as TimelineEvent;
      });
  } catch {
    return [];
  }
}

function statusClasses(status: TimelineStatus): string {
  if (status === 'done') return 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300';
  if (status === 'live') return 'border-orange-400/35 bg-orange-400/10 text-orange-300';
  if (status === 'cancelled') return 'border-zinc-500/30 bg-zinc-500/10 text-zinc-400 line-through';
  return 'border-zinc-500/20 bg-zinc-500/5 text-zinc-400';
}

export function TimelineManager({
  rawEvents,
  selectedStartId = '',
  onSaved,
}: {
  rawEvents: string;
  selectedStartId?: string;
  onSaved: () => Promise<void> | void;
}) {
  const [events, setEvents] = useState<TimelineEvent[]>(() =>
    sortTimelineEvents(parseEvents(rawEvents)).map((event, index) => ({
      ...event,
      sortOrder: index + 1,
    }))
  );
  const [startEventId, setStartEventId] = useState(selectedStartId);
  const [form, setForm] = useState<EventForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<SaveNotice>(null);
  const [now, setNow] = useState(() => Date.now());
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const duplicateKeys = useMemo(() => {
    const counts = new Map<string, number>();
    events.forEach((event) => {
      const key = toDhakaInput(event.startAt);
      if (!key) return;
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return new Set(
      [...counts.entries()].filter(([, count]) => count > 1).map(([key]) => key)
    );
  }, [events]);

  const duplicateFormStart = Boolean(
    form.startAt && events.some((event) => event.id !== form.id && toDhakaInput(event.startAt) === form.startAt)
  );

  const startMs = fromDhakaInput(form.startAt) ? Date.parse(fromDhakaInput(form.startAt)) : Number.NaN;
  const endMs = fromDhakaInput(form.endAt) ? Date.parse(fromDhakaInput(form.endAt)) : Number.NaN;
  const endInvalid = Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs;

  const liveCount = events.filter((event) => getTimelineStatus(event, now) === 'live').length;
  const publicCount = events.filter((event) => event.isVisible).length;
  const nextEvent = useMemo(
    () => getNextUpcomingEvent(events.filter((event) => event.isVisible), now),
    [events, now]
  );

  const persist = async (
    nextEvents: TimelineEvent[],
    extraUpdates: Record<string, string> = {},
    successMessage = 'Timeline saved to the Control Room.'
  ) => {
    const previous = events;
    setEvents(nextEvents);
    setSaving(true);
    setNotice(null);

    try {
      const updates: Record<string, string> = {
        timeline_events: JSON.stringify(nextEvents),
        ...extraUpdates,
      };
      const response = await fetch('/api/manager/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ updates }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) {
        throw new Error(result.error || 'Could not save the timeline.');
      }
      setNotice({ tone: 'ok', text: successMessage });
      // The write already succeeded. A failed refresh must not make the UI
      // pretend the save failed, so refresh errors are reported separately.
      try {
        await onSaved();
      } catch {
        setNotice({
          tone: 'ok',
          text: `${successMessage} Refresh the page to reload the latest sheet values.`,
        });
      }
      return true;
    } catch (error) {
      setEvents(previous);
      setNotice({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Could not save the timeline.',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const openNew = () => {
    const defaultStart = toDhakaInput(new Date(Date.now() + 60 * 60 * 1000).toISOString());
    setForm({ ...emptyForm, startAt: defaultStart });
    setDeleteId(null);
    setFormOpen(true);
  };

  const editEvent = (event: TimelineEvent) => {
    setForm({
      id: event.id,
      title: event.title,
      description: event.description || '',
      startAt: toDhakaInput(event.startAt),
      endAt: toDhakaInput(event.endAt),
      category: event.category,
      statusValue: event.statusMode === 'manual' ? event.manualStatus : 'auto',
      isVisible: event.isVisible !== false,
    });
    setDeleteId(null);
    setFormOpen(true);
  };

  const closeForm = () => {
    setForm(emptyForm);
    setFormOpen(false);
  };

  const submit = async (submitEvent: React.FormEvent) => {
    submitEvent.preventDefault();
    const title = form.title.trim();
    if (!title || !form.startAt) {
      setNotice({ tone: 'error', text: 'A title and start date/time are required.' });
      return;
    }

    const startAt = fromDhakaInput(form.startAt);
    const endAt = fromDhakaInput(form.endAt);
    if (endAt && Date.parse(endAt) <= Date.parse(startAt)) {
      setNotice({ tone: 'error', text: 'The end date/time must be after the start.' });
      return;
    }

    const existing = events.find((event) => event.id === form.id);
    const timestamp = new Date().toISOString();
    const updated: TimelineEvent = {
      id:
        form.id ||
        (typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `event-${Date.now()}`),
      title,
      description: form.description.trim(),
      startAt,
      endAt,
      category: form.category,
      statusMode: form.statusValue === 'auto' ? 'auto' : 'manual',
      manualStatus: form.statusValue === 'auto' ? 'upcoming' : form.statusValue,
      isVisible: form.isVisible,
      sortOrder: existing?.sortOrder ?? events.length + 1,
      createdAt: existing?.createdAt || timestamp,
      updatedAt: timestamp,
    };

    const nextEvents = existing
      ? events.map((event) => (event.id === form.id ? updated : event))
      : [...events, updated];

    const extraUpdates: Record<string, string> = {};
    if (startEventId === updated.id) {
      extraUpdates.tournament_start_iso = updated.startAt;
    }

    const saved = await persist(
      nextEvents.map((event, index) => ({ ...event, sortOrder: index + 1 })),
      extraUpdates,
      existing ? 'Deadline updated.' : 'Deadline added to the battle schedule.'
    );
    if (saved) closeForm();
  };

  const changeStatus = (event: TimelineEvent, value: string) => {
    const updated: TimelineEvent =
      value === 'auto'
        ? { ...event, statusMode: 'auto', updatedAt: new Date().toISOString() }
        : {
            ...event,
            statusMode: 'manual',
            manualStatus: value as TimelineStatus,
            updatedAt: new Date().toISOString(),
          };
    void persist(
      events.map((item) => (item.id === event.id ? updated : item)),
      {},
      value === 'auto'
        ? `Status for "${event.title}" is now automatic.`
        : `Status for "${event.title}" set to ${statusLabels[value as TimelineStatus]}.`
    );
  };

  const toggleVisibility = (event: TimelineEvent) => {
    void persist(
      events.map((item) =>
        item.id === event.id
          ? { ...item, isVisible: !item.isVisible, updatedAt: new Date().toISOString() }
          : item
      ),
      {},
      event.isVisible ? `"${event.title}" hidden from the public page.` : `"${event.title}" is now public.`
    );
  };

  const setAsTournamentStart = async (event: TimelineEvent) => {
    const previousStart = startEventId;
    setStartEventId(event.id);
    const saved = await persist(
      events,
      {
        tournament_start_event_id: event.id,
        tournament_start_iso: event.startAt,
      },
      `"${event.title}" now drives the hero Match Countdown.`
    );
    if (!saved) setStartEventId(previousStart);
  };

  const applyOrder = (nextEvents: TimelineEvent[], message: string) => {
    const ordered = nextEvents.map((event, index) => ({ ...event, sortOrder: index + 1 }));
    void persist(ordered, {}, message);
  };

  const move = (index: number, direction: -1 | 1) => {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= events.length) return;
    const nextEvents = [...events];
    [nextEvents[index], nextEvents[nextIndex]] = [nextEvents[nextIndex], nextEvents[index]];
    applyOrder(nextEvents, 'Timeline order updated.');
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) {
      setDragId(null);
      setDragOverId(null);
      return;
    }
    const from = events.findIndex((event) => event.id === dragId);
    const to = events.findIndex((event) => event.id === targetId);
    if (from < 0 || to < 0) return;
    const nextEvents = [...events];
    const [moved] = nextEvents.splice(from, 1);
    nextEvents.splice(to, 0, moved);
    applyOrder(nextEvents, 'Timeline order updated.');
    setDragId(null);
    setDragOverId(null);
  };

  const remove = async (event: TimelineEvent) => {
    const nextEvents = events
      .filter((item) => item.id !== event.id)
      .map((item, index) => ({ ...item, sortOrder: index + 1 }));
    const extraUpdates: Record<string, string> =
      startEventId === event.id
        ? { tournament_start_event_id: '', tournament_start_iso: '' }
        : {};
    const saved = await persist(
      nextEvents,
      extraUpdates,
      `"${event.title}" deleted from the timeline.`
    );
    if (saved) {
      setDeleteId(null);
      if (startEventId === event.id) setStartEventId('');
    }
  };

  return (
    <section className="space-y-5" aria-labelledby="timeline-manager-heading">
      <header className="clip-corner relative overflow-hidden border border-red-500/25 bg-[radial-gradient(ellipse_at_top_left,rgba(225,29,56,.2),transparent_55%),linear-gradient(145deg,rgba(26,12,16,.98),rgba(8,6,9,.98))] p-4 sm:p-6">
        <div className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(0deg,rgba(255,255,255,.025)_0,rgba(255,255,255,.025)_1px,transparent_1px,transparent_4px)]" aria-hidden="true" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-[.24em] text-red-300">
              <span className="h-2 w-2 animate-pulse rounded-full bg-red-500 shadow-[0_0_10px_rgba(239,68,68,.8)]" aria-hidden="true" />
              BBC // Schedule control
            </p>
            <h2 id="timeline-manager-heading" className="mt-1 font-display text-2xl font-bold uppercase tracking-wide text-white sm:text-3xl">
              Battle Timeline
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-400">
              Publish every deadline, control the public status, and choose which event powers the hero Match Countdown.
              All times are saved and shown in Asia/Dhaka (UTC+6).
            </p>
          </div>
          <button
            type="button"
            onClick={openNew}
            className="clip-cta inline-flex min-h-11 shrink-0 items-center justify-center gap-2 bg-red-600 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-[0_0_22px_rgba(225,29,56,.25)] transition hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <Plus className="h-4 w-4" /> Add event
          </button>
        </div>

        <div className="relative mt-5 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {[
            { label: 'Total events', value: events.length, color: 'text-white' },
            { label: 'Public', value: publicCount, color: 'text-emerald-300' },
            { label: 'Live now', value: liveCount, color: 'text-orange-300' },
            { label: 'Next up', value: nextEvent ? formatDhakaDateTime(nextEvent.startAt) : 'None', color: 'text-trophy-400', wide: true },
          ].map((stat) => (
            <span
              key={stat.label}
              className={`min-w-0 rounded border border-white/10 bg-black/30 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-slate-300 ${stat.wide ? 'col-span-2 sm:col-span-1' : ''}`}
            >
              <span className="block text-[8px] text-slate-500">{stat.label}</span>
              <span className={`mt-0.5 block truncate font-bold ${stat.color}`}>{stat.value}</span>
            </span>
          ))}
        </div>
      </header>

      {notice && (
        <p
          role={notice.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`flex items-start gap-2 rounded-lg border px-4 py-3 text-sm ${
            notice.tone === 'error'
              ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              : 'border-emerald-500/25 bg-emerald-500/10 text-emerald-100'
          }`}
        >
          {notice.tone === 'error' ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{notice.text}</span>
        </p>
      )}

      {formOpen && (
        <form
          onSubmit={submit}
          className="clip-corner space-y-4 border border-trophy-400/25 bg-[radial-gradient(ellipse_at_top_right,rgba(251,191,36,.07),transparent_48%),#100b0d] p-4 sm:p-6"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-mono text-[9px] font-bold uppercase tracking-[.2em] text-trophy-400">
                {form.id ? 'Modify deadline' : 'New deadline'}
              </p>
              <h3 className="mt-1 font-display text-lg font-bold uppercase text-white">
                {form.id ? 'Edit timeline event' : 'Add timeline event'}
              </h3>
            </div>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close event form"
              className="grid h-9 w-9 place-items-center rounded border border-white/10 text-slate-400 transition hover:bg-white/5 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-trophy-400"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 sm:col-span-2">
              Title <span className="text-red-400">*</span>
              <input
                required
                maxLength={100}
                value={form.title}
                onChange={(inputEvent) => setForm({ ...form, title: inputEvent.target.value })}
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm normal-case tracking-normal text-white outline-none transition focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
                placeholder="Registration Closes"
              />
            </label>

            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300 sm:col-span-2">
              Short description
              <input
                maxLength={180}
                value={form.description}
                onChange={(inputEvent) => setForm({ ...form, description: inputEvent.target.value })}
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm normal-case tracking-normal text-white outline-none transition focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
                placeholder="One line that explains the deadline"
              />
            </label>

            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Start date & time (Dhaka) <span className="text-red-400">*</span>
              <input
                required
                type="datetime-local"
                step={60}
                value={form.startAt}
                onChange={(inputEvent) => setForm({ ...form, startAt: inputEvent.target.value })}
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
              />
            </label>

            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              End date & time (optional)
              <input
                type="datetime-local"
                step={60}
                value={form.endAt}
                onChange={(inputEvent) => setForm({ ...form, endAt: inputEvent.target.value })}
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm text-white outline-none transition focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
              />
            </label>

            {endInvalid && (
              <p className="flex items-center gap-2 text-xs text-rose-300 sm:col-span-2">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> The end must be after the start.
              </p>
            )}
            {duplicateFormStart && (
              <p className="flex items-center gap-2 text-xs text-amber-300 sm:col-span-2">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Another event starts at the same time. You can save, but check the schedule.
              </p>
            )}

            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Category
              <select
                value={form.category}
                onChange={(inputEvent) => setForm({ ...form, category: inputEvent.target.value as TimelineCategory })}
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm text-white focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
              >
                {TIMELINE_CATEGORIES.map((category) => (
                  <option key={category} value={category}>
                    {categoryLabels[category]}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-300">
              Status mode
              <select
                value={form.statusValue}
                onChange={(inputEvent) =>
                  setForm({ ...form, statusValue: inputEvent.target.value as EventForm['statusValue'] })
                }
                className="w-full rounded-sm border border-slate-700 bg-arena-950 px-3 py-2.5 text-sm text-white focus:border-red-400 focus-visible:ring-2 focus-visible:ring-red-400/30"
              >
                <option value="auto">Auto (use clock)</option>
                {TIMELINE_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    Manual: {statusLabels[status]}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex min-h-11 items-center gap-2 self-end rounded-sm border border-white/10 bg-arena-950 px-3 py-2.5 text-xs font-semibold text-slate-200 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.isVisible}
                onChange={(inputEvent) => setForm({ ...form, isVisible: inputEvent.target.checked })}
                className="accent-red-500"
              />
              Show on public Battle Timeline
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
            <button
              type="submit"
              disabled={saving || endInvalid || !form.title.trim() || !form.startAt}
              className="inline-flex min-h-11 items-center gap-2 bg-red-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              {form.id ? 'Save event' : 'Add event'}
            </button>
            <button
              type="button"
              onClick={closeForm}
              className="inline-flex min-h-11 items-center gap-2 border border-white/15 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-slate-300 transition hover:text-white"
            >
              <X className="h-4 w-4" /> Cancel
            </button>
            <span className="ml-auto font-mono text-[9px] uppercase tracking-wider text-slate-500">
              Dhaka time • UTC+6
            </span>
          </div>
        </form>
      )}

      {events.length === 0 ? (
        <div className="clip-corner border border-dashed border-slate-700 bg-arena-900/60 px-4 py-12 text-center">
          <CalendarClock className="mx-auto h-8 w-8 text-slate-600" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-slate-300">No timeline events yet.</p>
          <p className="mt-1 text-xs text-slate-500">Add the first deadline to power the public Battle Timeline.</p>
        </div>
      ) : (
        <ol className="space-y-3" aria-label="Timeline events in display order">
          {events.map((event, index) => {
            const status = getTimelineStatus(event, now);
            const selectedStart = event.id === startEventId;
            const isDuplicate = duplicateKeys.has(toDhakaInput(event.startAt));
            const isDragging = dragId === event.id;
            const isDropTarget = dragOverId === event.id && dragId !== event.id;

            return (
              <li
                key={event.id}
                onDragOver={(dragEvent) => {
                  dragEvent.preventDefault();
                  dragEvent.dataTransfer.dropEffect = 'move';
                  if (dragOverId !== event.id) setDragOverId(event.id);
                }}
                onDragLeave={() => setDragOverId((current) => (current === event.id ? null : current))}
                onDrop={(dragEvent) => {
                  dragEvent.preventDefault();
                  dropOn(event.id);
                }}
                className={`clip-corner border bg-arena-900/85 transition-all ${
                  isDropTarget
                    ? 'border-trophy-400/70 shadow-[0_0_22px_rgba(251,191,36,.14)]'
                    : 'border-white/10 hover:border-red-500/30'
                } ${isDragging ? 'opacity-45' : ''}`}
              >
                <div className="flex min-w-0 flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="flex min-w-0 items-start gap-3">
                    <span
                      draggable
                      onDragStart={(dragEvent) => {
                        setDragId(event.id);
                        dragEvent.dataTransfer.effectAllowed = 'move';
                        dragEvent.dataTransfer.setData('text/plain', event.id);
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setDragOverId(null);
                      }}
                      title="Drag to reorder"
                      aria-hidden="true"
                      className="mt-1 hidden cursor-grab touch-none rounded p-1 text-slate-600 transition hover:bg-white/5 hover:text-slate-300 active:cursor-grabbing sm:block"
                    >
                      <GripVertical className="h-4 w-4" />
                    </span>

                    <span
                      className={`grid h-10 w-10 shrink-0 place-items-center border font-mono text-xs font-bold ${
                        selectedStart
                          ? 'border-trophy-400/45 bg-trophy-400/10 text-trophy-300'
                          : 'border-red-500/25 bg-red-500/10 text-red-300'
                      }`}
                      aria-hidden="true"
                    >
                      {String(index + 1).padStart(2, '0')}
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="break-words font-display text-base font-bold uppercase tracking-wide text-white">
                          {event.title}
                        </h3>
                        {selectedStart && (
                          <span className="inline-flex items-center gap-1 rounded border border-trophy-400/25 bg-trophy-400/10 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider text-trophy-300">
                            <Star className="h-3 w-3" aria-hidden="true" /> Hero countdown
                          </span>
                        )}
                        {!event.isVisible && (
                          <span className="rounded border border-slate-500/30 bg-slate-500/10 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider text-slate-400">
                            Hidden
                          </span>
                        )}
                        {isDuplicate && (
                          <span className="inline-flex items-center gap-1 rounded border border-amber-400/25 bg-amber-400/10 px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider text-amber-300">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" /> Same start
                          </span>
                        )}
                      </div>

                      {event.description && (
                        <p className="mt-1 break-words text-xs leading-relaxed text-slate-400">
                          {event.description}
                        </p>
                      )}

                      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-mono text-[9px] uppercase tracking-wide text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 className="h-3 w-3 text-red-400" aria-hidden="true" />
                          {formatDhakaDateTime(event.startAt)}
                        </span>
                        {event.endAt && (
                          <span className="text-slate-500">
                            until {formatDhakaDateTime(event.endAt)}
                          </span>
                        )}
                        <span className="rounded border border-white/10 px-1.5 py-0.5 text-[8px]">
                          {categoryLabels[event.category]}
                        </span>
                        <span className="rounded border border-white/10 px-1.5 py-0.5 text-[8px]">
                          {event.statusMode === 'manual' ? 'Manual' : 'Auto'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pl-0 sm:pl-14 lg:pl-0">
                    <span className={`rounded border px-2 py-1 font-mono text-[8px] font-bold uppercase tracking-wider ${statusClasses(status)}`}>
                      {status === 'live' ? '● Live now' : statusLabels[status]}
                    </span>

                    <select
                      aria-label={`Status override for ${event.title}`}
                      value={event.statusMode === 'manual' ? event.manualStatus : 'auto'}
                      onChange={(inputEvent) => changeStatus(event, inputEvent.target.value)}
                      disabled={saving}
                      className="min-h-9 max-w-40 rounded border border-slate-700 bg-arena-950 px-2 font-mono text-[9px] font-semibold text-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400 disabled:opacity-50"
                    >
                      <option value="auto">Auto status</option>
                      {TIMELINE_STATUSES.map((item) => (
                        <option key={item} value={item}>
                          {statusLabels[item]}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => toggleVisibility(event)}
                      disabled={saving}
                      aria-label={`${event.isVisible ? 'Hide' : 'Show'} ${event.title} on the public page`}
                      title={event.isVisible ? 'Hide from public page' : 'Show on public page'}
                      className={`grid h-9 w-9 place-items-center rounded border transition disabled:opacity-50 ${
                        event.isVisible
                          ? 'border-slate-700 text-slate-300 hover:border-emerald-400/50 hover:text-emerald-300'
                          : 'border-amber-400/30 bg-amber-400/10 text-amber-300 hover:bg-amber-400/15'
                      }`}
                    >
                      {event.isVisible ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => void setAsTournamentStart(event)}
                      disabled={saving || selectedStart}
                      title={selectedStart ? 'This event already drives the hero countdown' : 'Set as tournament start'}
                      aria-label={`Set ${event.title} as tournament start`}
                      className={`grid h-9 w-9 place-items-center rounded border transition disabled:opacity-45 ${
                        selectedStart
                          ? 'border-trophy-400/45 bg-trophy-400/10 text-trophy-300'
                          : 'border-slate-700 text-trophy-300 hover:border-trophy-300 hover:bg-trophy-300/10'
                      }`}
                    >
                      <CalendarPlus className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => move(index, -1)}
                        disabled={saving || index === 0}
                        aria-label={`Move ${event.title} up`}
                        className="grid h-9 w-9 place-items-center rounded border border-slate-700 text-slate-300 transition hover:border-white/40 hover:text-white disabled:opacity-25"
                      >
                        <ArrowUp className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => move(index, 1)}
                        disabled={saving || index === events.length - 1}
                        aria-label={`Move ${event.title} down`}
                        className="grid h-9 w-9 place-items-center rounded border border-slate-700 text-slate-300 transition hover:border-white/40 hover:text-white disabled:opacity-25"
                      >
                        <ArrowDown className="h-4 w-4" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => editEvent(event)}
                      aria-label={`Edit ${event.title}`}
                      className="grid h-9 w-9 place-items-center rounded border border-slate-700 text-slate-300 transition hover:border-red-400/60 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeleteId(event.id)}
                      disabled={saving}
                      aria-label={`Delete ${event.title}`}
                      className="grid h-9 w-9 place-items-center rounded border border-rose-500/20 text-rose-300 transition hover:border-rose-400 hover:bg-rose-500/10 disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {deleteId === event.id && (
                  <div className="mx-3 mb-3 flex flex-col gap-3 border border-rose-500/25 bg-rose-500/[0.07] px-3 py-3 sm:mx-4 sm:mb-4 sm:flex-row sm:items-center sm:justify-between">
                    <p className="text-xs text-rose-200">
                      Delete <strong className="font-bold text-white">{event.title}</strong>? This cannot be undone
                      {startEventId === event.id ? ' and the hero countdown will be cleared' : ''}.
                    </p>
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        onClick={() => setDeleteId(null)}
                        className="min-h-9 rounded border border-white/15 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-300 transition hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => void remove(event)}
                        disabled={saving}
                        className="inline-flex min-h-9 items-center gap-1.5 rounded bg-rose-600 px-3 text-[10px] font-bold uppercase tracking-wider text-white transition hover:bg-rose-500 disabled:opacity-50"
                      >
                        {saving ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                        Delete
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ol>
      )}

      <div className="flex flex-col gap-2 border-t border-white/10 pt-4 font-mono text-[9px] uppercase tracking-wider text-slate-500 sm:flex-row sm:items-center sm:justify-between">
        <span className="inline-flex items-center gap-1.5">
          <GripVertical className="h-3.5 w-3.5" aria-hidden="true" />
          Drag the handle on desktop, or use the arrows on mobile.
        </span>
        <span className="inline-flex items-center gap-1.5">
          {saving ? (
            <>
              <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> Saving to the organizer sheet…
            </>
          ) : (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" /> Synced with the live schedule
            </>
          )}
        </span>
      </div>
    </section>
  );
}
