import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import {
  createCalendarEvent,
  deleteCalendarEvent,
  fetchCalendarEvents,
  updateCalendarEvent,
} from '@/services/calendarService';
import { CALENDAR_CATEGORIES } from '@/utils/constants';
import {
  formatJakartaShortDate,
  formatJakartaTime,
  getJakartaDatePart,
  getJakartaDateString,
  getJakartaTimePart,
  toJakartaIso,
} from '@/utils/date';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import type { CalendarCategory, CalendarEvent } from '@/types/database';

type ViewMode = 'month' | 'week';

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function addDaysToYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.toISOString().slice(0, 10);
}

function getMonthGridDays(year: number, monthIndex: number): { ymd: string; inMonth: boolean }[] {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const dow = (firstDay.getUTCDay() + 6) % 7; // Monday = 0
  const startYmd = addDaysToYmd(firstDay.toISOString().slice(0, 10), -dow);
  return Array.from({ length: 42 }, (_, idx) => {
    const ymd = addDaysToYmd(startYmd, idx);
    const m = Number(ymd.slice(5, 7)) - 1;
    return { ymd, inMonth: m === monthIndex };
  });
}

function getWeekDaysFromYmd(ymd: string): string[] {
  const [y, m, d] = ymd.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dow = (dt.getUTCDay() + 6) % 7;
  const monday = addDaysToYmd(ymd, -dow);
  return Array.from({ length: 7 }, (_, i) => addDaysToYmd(monday, i));
}

export const CalendarPage: React.FC = () => {
  const { user, couple, members } = useAuth();
  const { showToast } = useToast();

  const todayYmd = getJakartaDateString();
  const [selectedYmd, setSelectedYmd] = useState(todayYmd);
  const [cursorYear, setCursorYear] = useState(Number(todayYmd.slice(0, 4)));
  const [cursorMonth, setCursorMonth] = useState(Number(todayYmd.slice(5, 7)) - 1);
  const [viewMode, setViewMode] = useState<ViewMode>('month');

  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<CalendarEvent | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dateStr, setDateStr] = useState(todayYmd);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [category, setCategory] = useState<CalendarCategory>('Personal');
  const [isShared, setIsShared] = useState(false);
  const [saving, setSaving] = useState(false);

  const loadEvents = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const data = await fetchCalendarEvents(couple.id);
      setEvents(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load calendar.', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, showToast]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`calendar:${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'calendar_events',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const ev = payload.new as CalendarEvent;
            setEvents((prev) => (prev.some((e) => e.id === ev.id) ? prev : [...prev, ev]));
          } else if (payload.eventType === 'UPDATE') {
            const ev = payload.new as CalendarEvent;
            setEvents((prev) => prev.map((e) => (e.id === ev.id ? ev : e)));
          } else if (payload.eventType === 'DELETE') {
            const old = payload.old as { id: string };
            setEvents((prev) => prev.filter((e) => e.id !== old.id));
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    for (const ev of events) {
      const key = getJakartaDatePart(ev.start_at);
      const list = map.get(key) ?? [];
      list.push(ev);
      map.set(key, list);
    }
    return map;
  }, [events]);

  const selectedDayEvents = useMemo(
    () =>
      (eventsByDate.get(selectedYmd) ?? []).sort(
        (a, b) => new Date(a.start_at).getTime() - new Date(b.start_at).getTime()
      ),
    [eventsByDate, selectedYmd]
  );

  const monthDays = useMemo(
    () => getMonthGridDays(cursorYear, cursorMonth),
    [cursorYear, cursorMonth]
  );

  const weekDays = useMemo(() => getWeekDaysFromYmd(selectedYmd), [selectedYmd]);

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(cursorYear, cursorMonth, 1)));

  const shiftMonth = (delta: number) => {
    const d = new Date(Date.UTC(cursorYear, cursorMonth + delta, 1));
    setCursorYear(d.getUTCFullYear());
    setCursorMonth(d.getUTCMonth());
  };

  const openCreateModal = () => {
    setEditingEvent(null);
    setTitle('');
    setDescription('');
    setDateStr(selectedYmd);
    setStartTime('09:00');
    setEndTime('10:00');
    setCategory('Date');
    setIsShared(false);
    setModalOpen(true);
  };

  const openEditModal = (ev: CalendarEvent) => {
    setEditingEvent(ev);
    setTitle(ev.title);
    setDescription(ev.description ?? '');
    setDateStr(getJakartaDatePart(ev.start_at));
    setStartTime(getJakartaTimePart(ev.start_at));
    setEndTime(getJakartaTimePart(ev.end_at));
    setCategory(ev.category);
    setIsShared(ev.is_shared);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple?.id || !user?.id || !title.trim()) return;
    if (endTime < startTime) {
      showToast('End time must be after start time.', { variant: 'error' });
      return;
    }
    setSaving(true);
    try {
      const start_at = toJakartaIso(dateStr, startTime);
      const end_at = toJakartaIso(dateStr, endTime);

      if (editingEvent) {
        const updated = await updateCalendarEvent(editingEvent.id, {
          title: title.trim(),
          description: description.trim() || null,
          category,
          start_at,
          end_at,
          is_shared: isShared,
        });
        setEvents((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
        showToast('Agenda updated.', { variant: 'success' });
      } else {
        const created = await createCalendarEvent({
          couple_id: couple.id,
          user_id: user.id,
          title: title.trim(),
          description,
          category,
          start_at,
          end_at,
          is_shared: isShared,
        });
        setEvents((prev) => (prev.some((item) => item.id === created.id) ? prev : [...prev, created]));
        setSelectedYmd(dateStr);
        showToast('Agenda added to calendar!', { variant: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save agenda.', {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (ev: CalendarEvent) => {
    try {
      await deleteCalendarEvent(ev.id);
      setEvents((prev) => prev.filter((item) => item.id !== ev.id));
      showToast('Agenda removed.', { variant: 'info' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete agenda.', {
        variant: 'error',
      });
    }
  };

  const getOwnerBadge = (ev: CalendarEvent) => {
    if (ev.is_shared) {
      return {
        label: 'Together',
        dot: 'bg-terracotta',
        pill: 'bg-blush-soft text-terracotta-dark border-blush',
      };
    }
    if (ev.user_id === user?.id) {
      const myName = members.find((m) => m.user_id === user.id)?.profile?.full_name.split(' ')[0] || 'You';
      return {
        label: myName,
        dot: 'bg-terracotta-light',
        pill: 'bg-canvas text-ink border-border',
      };
    }
    const partnerName =
      members.find((m) => m.user_id === ev.user_id)?.profile?.full_name.split(' ')[0] || 'Partner';
    return {
      label: partnerName,
      dot: 'bg-sage-dark',
      pill: 'bg-sage-light/60 text-sage-dark border-sage/40',
    };
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Shared Calendar</h1>
          <p className="text-sm text-ink-muted">
            Coordinate routines, work blocks, and dates together (WIB / Asia Jakarta).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-white p-1">
            {(['month', 'week'] as ViewMode[]).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                  viewMode === m ? 'bg-blush-soft text-terracotta-dark' : 'text-ink-muted hover:text-ink'
                }`}
              >
                {m} View
              </button>
            ))}
          </div>

          <button type="button" onClick={openCreateModal} className="btn-primary px-3.5 py-2 text-xs">
            <Plus className="h-3.5 w-3.5" />
            Add Agenda
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Calendar Grid */}
        <div className="surface-card p-4 sm:p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-serif text-2xl text-ink">{monthLabel}</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setSelectedYmd(todayYmd);
                  setCursorYear(Number(todayYmd.slice(0, 4)));
                  setCursorMonth(Number(todayYmd.slice(5, 7)) - 1);
                }}
                className="btn-ghost px-2.5 py-1.5 text-xs"
              >
                Today
              </button>
              <button
                type="button"
                onClick={() =>
                  viewMode === 'month'
                    ? shiftMonth(-1)
                    : setSelectedYmd((prev) => addDaysToYmd(prev, -7))
                }
                className="rounded-xl border border-border p-1.5 text-ink-muted hover:bg-muted"
                aria-label="Previous"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() =>
                  viewMode === 'month'
                    ? shiftMonth(1)
                    : setSelectedYmd((prev) => addDaysToYmd(prev, 7))
                }
                className="rounded-xl border border-border p-1.5 text-ink-muted hover:bg-muted"
                aria-label="Next"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Weekday Headers */}
          <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-1">
                {day}
              </div>
            ))}
          </div>

          {viewMode === 'month' ? (
            <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
              {monthDays.map(({ ymd, inMonth }) => {
                const dayEvents = eventsByDate.get(ymd) ?? [];
                const isSelected = ymd === selectedYmd;
                const isToday = ymd === todayYmd;

                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedYmd(ymd)}
                    className={`flex min-h-[58px] flex-col items-start justify-between rounded-xl border p-1.5 text-left transition-all sm:min-h-[76px] sm:p-2 ${
                      isSelected
                        ? 'border-terracotta bg-blush-soft/50 shadow-xs'
                        : inMonth
                        ? 'border-border/60 bg-white hover:bg-canvas'
                        : 'border-transparent bg-canvas/40 text-ink-subtle'
                    }`}
                  >
                    <span
                      className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium ${
                        isToday
                          ? 'bg-terracotta text-white'
                          : inMonth
                          ? 'text-ink'
                          : 'text-ink-subtle'
                      }`}
                    >
                      {Number(ymd.slice(8, 10))}
                    </span>
                    <div className="flex w-full flex-wrap gap-1 pt-1">
                      {dayEvents.slice(0, 3).map((ev) => {
                        const badge = getOwnerBadge(ev);
                        return (
                          <span
                            key={ev.id}
                            className={`h-1.5 w-1.5 rounded-full sm:h-1.5 sm:w-full sm:rounded-full ${badge.dot}`}
                            title={ev.title}
                          />
                        );
                      })}
                      {dayEvents.length > 3 && (
                        <span className="text-[9px] font-medium text-ink-subtle">
                          +{dayEvents.length - 3}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
              {weekDays.map((ymd) => {
                const dayEvents = eventsByDate.get(ymd) ?? [];
                const isSelected = ymd === selectedYmd;
                return (
                  <button
                    key={ymd}
                    type="button"
                    onClick={() => setSelectedYmd(ymd)}
                    className={`flex min-h-[120px] flex-col rounded-xl border p-2.5 text-left transition-all ${
                      isSelected
                        ? 'border-terracotta bg-blush-soft/40'
                        : 'border-border bg-white hover:bg-canvas'
                    }`}
                  >
                    <span className="text-xs font-semibold text-ink">
                      {formatJakartaShortDate(`${ymd}T00:00:00+07:00`).split(',')[0]}
                    </span>
                    <div className="mt-2 space-y-1">
                      {dayEvents.map((ev) => (
                        <div
                          key={ev.id}
                          className="truncate rounded-md bg-canvas px-1.5 py-0.5 text-[10px] font-medium text-ink border border-border/60"
                        >
                          {formatJakartaTime(ev.start_at)} {ev.title}
                        </div>
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-[11px] text-ink-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-terracotta" /> Shared Together
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-terracotta-light" /> Your Agenda
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-sage-dark" /> Partner’s Agenda
            </span>
          </div>
        </div>

        {/* Daily Agenda Sidebar */}
        <div className="surface-card p-5 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-ink-subtle">
                Daily Agenda
              </p>
              <h3 className="font-serif text-2xl text-ink">
                {formatJakartaShortDate(`${selectedYmd}T12:00:00+07:00`)}
              </h3>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-xl bg-muted p-2 text-ink hover:bg-border"
              aria-label="Add agenda on this day"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              <div className="h-16 animate-pulse rounded-xl bg-muted" />
              <div className="h-16 animate-pulse rounded-xl bg-muted" />
            </div>
          ) : selectedDayEvents.length === 0 ? (
            <EmptyState
              icon={CalendarIcon}
              title="Nothing scheduled"
              description="This day is open. Add a personal block or a shared date."
            />
          ) : (
            <div className="space-y-3">
              {selectedDayEvents.map((ev) => {
                const owner = getOwnerBadge(ev);
                const catStyle = CALENDAR_CATEGORIES.find((c) => c.value === ev.category);
                const canEdit = ev.user_id === user?.id || ev.is_shared;
                return (
                  <div
                    key={ev.id}
                    className="rounded-2xl border border-border bg-canvas/70 p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-ink">{ev.title}</p>
                        <p className="text-xs text-ink-muted">
                          {formatJakartaTime(ev.start_at)} – {formatJakartaTime(ev.end_at)} WIB
                        </p>
                      </div>
                      {canEdit && (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(ev)}
                            className="rounded-lg p-1 text-ink-subtle hover:bg-white hover:text-ink"
                            aria-label="Edit agenda"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDelete(ev)}
                            className="rounded-lg p-1 text-ink-subtle hover:bg-blush-soft hover:text-terracotta-dark"
                            aria-label="Delete agenda"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    {ev.description && (
                      <p className="text-xs leading-relaxed text-ink-muted">{ev.description}</p>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${owner.pill}`}
                      >
                        {ev.is_shared && <Users className="h-2.5 w-2.5" />}
                        {owner.label}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          catStyle?.badgeClass || ''
                        }`}
                      >
                        {ev.category}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingEvent ? 'Edit Agenda' : 'New Agenda'}
        subtitle="All times use Asia/Jakarta (WIB)."
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekend Coffee Date"
              className="input-field"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Date</label>
              <input
                type="date"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Start Time</label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="input-field"
                required
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">End Time</label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="input-field"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as CalendarCategory)}
              className="input-field"
            >
              {CALENDAR_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Description (optional)
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Location, notes, or details..."
              className="input-field resize-none"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border bg-canvas px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={isShared}
              onChange={(e) => setIsShared(e.target.checked)}
              className="h-4 w-4 rounded border-border text-terracotta focus:ring-terracotta"
            />
            <div>
              <p className="text-xs font-semibold text-ink">Shared agenda for both of us</p>
              <p className="text-[11px] text-ink-muted">
                Both partners can view and update shared plans.
              </p>
            </div>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingEvent ? 'Save Changes' : 'Save Agenda'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
