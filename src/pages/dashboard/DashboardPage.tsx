import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  ListTodo,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import { updateMyActivityStatus } from '@/services/workspaceService';
import { fetchTasks } from '@/services/tasksService';
import { fetchCalendarEvents } from '@/services/calendarService';
import { fetchMoods } from '@/services/moodService';
import { fetchActivityLogs } from '@/services/activityService';
import { ACTIVITY_STATUS_OPTIONS, MOOD_OPTIONS } from '@/utils/constants';
import {
  formatJakartaFullDate,
  formatJakartaTime,
  formatRelativeTime,
  getJakartaDatePart,
  getJakartaDateString,
  getJakartaGreeting,
} from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { CardSkeleton } from '@/components/common/Skeleton';
import type {
  ActivityLog,
  ActivityStatusType,
  CalendarEvent,
  DailyMood,
  TaskItem,
} from '@/types/database';

export const DashboardPage: React.FC = () => {
  const { user, profile, partner, couple, members, activityStatuses, onlineUserIds } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [moods, setMoods] = useState<DailyMood[]>([]);
  const [activities, setActivities] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDashboard = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const [tasksRes, eventsRes, moodsRes, logsRes] = await Promise.all([
        fetchTasks(couple.id),
        fetchCalendarEvents(couple.id),
        fetchMoods(couple.id, 10),
        fetchActivityLogs(couple.id, 6),
      ]);
      setTasks(tasksRes);
      setEvents(eventsRes);
      setMoods(moodsRes);
      setActivities(logsRes);
    } catch {
      showToast('Could not load dashboard overview.', { variant: 'error' });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, showToast]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`dashboard-overview:${couple.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `couple_id=eq.${couple.id}` },
        () => void loadDashboard()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'calendar_events',
          filter: `couple_id=eq.${couple.id}`,
        },
        () => void loadDashboard()
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'daily_moods',
          filter: `couple_id=eq.${couple.id}`,
        },
        () => void loadDashboard()
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          const log = payload.new as ActivityLog;
          setActivities((prev) =>
            prev.some((a) => a.id === log.id) ? prev : [log, ...prev].slice(0, 6)
          );
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id, loadDashboard]);

  const handleStatusChange = async (nextStatus: ActivityStatusType) => {
    if (!couple?.id || !user?.id) return;
    setUpdatingStatus(true);
    try {
      await updateMyActivityStatus(couple.id, user.id, nextStatus);
      showToast(`Status updated to ${nextStatus}`, { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', {
        variant: 'error',
      });
    } finally {
      setUpdatingStatus(false);
    }
  };

  const todayKey = getJakartaDateString();
  const firstName = profile?.full_name?.split(' ')[0] || 'Friend';

  const myStatus = activityStatuses.find((s) => s.user_id === user?.id);
  const partnerStatus = partner ? activityStatuses.find((s) => s.user_id === partner.id) : undefined;

  const todayEvents = events.filter((e) => getJakartaDatePart(e.start_at) === todayKey);
  const todayTasks = tasks.filter(
    (t) =>
      !t.deadline ||
      getJakartaDatePart(t.deadline) === todayKey ||
      getJakartaDatePart(t.created_at) === todayKey
  );
  const completedTasksCount = tasks.filter((t) => t.is_completed).length;
  const totalTasksCount = tasks.length;

  const myTodayMood = moods.find((m) => m.user_id === user?.id && m.mood_date === todayKey);
  const partnerTodayMood = partner
    ? moods.find((m) => m.user_id === partner.id && m.mood_date === todayKey)
    : undefined;

  const getMemberName = (userId: string) => {
    const found = members.find((m) => m.user_id === userId)?.profile;
    return found?.full_name || 'Partner';
  };

  const getMemberAvatar = (userId: string) =>
    members.find((m) => m.user_id === userId)?.profile?.avatar_url;

  return (
    <div className="space-y-6 animate-fade-up">
      {/* Welcome Banner */}
      <section className="surface-card relative overflow-hidden p-6 sm:p-8">
        <div className="absolute -right-12 -top-12 h-44 w-44 rounded-full bg-blush-soft/70 blur-2xl pointer-events-none" />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-terracotta-dark">
              {formatJakartaFullDate()}
            </p>
            <h1 className="mt-1 font-serif text-3xl text-ink sm:text-4xl">
              {getJakartaGreeting()}, {firstName}!
            </h1>
            <p className="mt-1.5 text-sm text-ink-muted">
              Let’s make today a little more meaningful.
            </p>
          </div>

          {!partner && (
            <Link to="/settings" className="btn-primary shrink-0 self-start sm:self-center">
              <UserPlus className="h-4 w-4" />
              Invite Your Partner
            </Link>
          )}
        </div>
      </section>

      {/* Current Activity Status */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Current Activity Status</h2>
          <span className="text-xs text-ink-subtle">Live sync across devices</span>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {/* My Activity Card */}
          <div className="surface-card p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar
                  name={profile?.full_name}
                  url={profile?.avatar_url}
                  size="lg"
                  isOnline={user ? onlineUserIds.includes(user.id) : true}
                  ringColor="terracotta"
                />
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-ink">
                      {profile?.full_name || 'You'}
                    </h3>
                    <span className="rounded-full bg-blush-soft px-2 py-0.5 text-[10px] font-medium text-terracotta-dark">
                      You
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {user && onlineUserIds.includes(user.id) ? 'Online now' : 'Offline'} •{' '}
                    {myStatus ? `Updated ${formatRelativeTime(myStatus.updated_at)}` : 'Ready'}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-ink">
                <span>
                  {ACTIVITY_STATUS_OPTIONS.find((o) => o.value === (myStatus?.status ?? 'Available'))
                    ?.emoji || '✨'}
                </span>
                {myStatus?.status ?? 'Available'}
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {ACTIVITY_STATUS_OPTIONS.map((opt) => {
                const active = (myStatus?.status ?? 'Available') === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    disabled={updatingStatus}
                    onClick={() => void handleStatusChange(opt.value)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all ${
                      active
                        ? 'border-terracotta bg-blush-soft text-terracotta-dark'
                        : 'border-border bg-white text-ink-muted hover:bg-canvas hover:text-ink'
                    }`}
                  >
                    <span>{opt.emoji}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Partner Activity Card */}
          <div className="surface-card p-5">
            {partner ? (
              <div className="flex h-full flex-col justify-between">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Avatar
                      name={partner.full_name}
                      url={partner.avatar_url}
                      size="lg"
                      isOnline={onlineUserIds.includes(partner.id)}
                      ringColor="sage"
                    />
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-ink">{partner.full_name}</h3>
                        <span className="rounded-full bg-sage-light/60 px-2 py-0.5 text-[10px] font-medium text-sage-dark">
                          Partner
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-ink-muted">
                        {onlineUserIds.includes(partner.id) ? 'Online now' : 'Offline'} •{' '}
                        {partnerStatus
                          ? `Updated ${formatRelativeTime(partnerStatus.updated_at)}`
                          : 'No status yet'}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-canvas px-3 py-1 text-xs font-medium text-ink">
                    <span>
                      {ACTIVITY_STATUS_OPTIONS.find(
                        (o) => o.value === (partnerStatus?.status ?? 'Available')
                      )?.emoji || '✨'}
                    </span>
                    {partnerStatus?.status ?? 'Available'}
                  </span>
                </div>

                <div className="mt-4 rounded-xl bg-canvas px-3.5 py-2.5 text-xs text-ink-muted">
                  {onlineUserIds.includes(partner.id)
                    ? `${partner.full_name.split(' ')[0]} is active in your shared space right now.`
                    : `Any updates you leave here will sync automatically when ${
                        partner.full_name.split(' ')[0]
                      } returns.`}
                </div>
              </div>
            ) : (
              <div className="flex h-full flex-col items-center justify-center py-4 text-center">
                <p className="text-sm font-semibold text-ink">No partner connected yet</p>
                <p className="mt-1 max-w-xs text-xs text-ink-muted">
                  Send an invitation code from Settings so your partner can join this workspace.
                </p>
                <Link to="/settings" className="btn-secondary mt-3 text-xs">
                  <UserPlus className="h-3.5 w-3.5" />
                  Generate Invite
                </Link>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Today's Overview */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <CardSkeleton />
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <section className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {/* Tasks Summary Card */}
          <div className="surface-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  <ListTodo className="h-4 w-4 text-terracotta" />
                  Daily Tasks
                </div>
                <Link
                  to="/tasks"
                  className="text-xs font-medium text-terracotta hover:text-terracotta-dark"
                >
                  View all
                </Link>
              </div>

              <div className="mt-4 flex items-end justify-between">
                <div>
                  <p className="font-serif text-3xl text-ink">
                    {completedTasksCount}
                    <span className="text-lg text-ink-subtle"> / {totalTasksCount}</span>
                  </p>
                  <p className="text-xs text-ink-muted">
                    {todayTasks.length} scheduled around today
                  </p>
                </div>
                <div className="flex items-center gap-1 text-xs font-medium text-sage-dark">
                  <CheckCircle2 className="h-4 w-4" />
                  {totalTasksCount > 0
                    ? `${Math.round((completedTasksCount / totalTasksCount) * 100)}%`
                    : '0%'}
                </div>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-terracotta transition-all duration-300"
                  style={{
                    width: `${
                      totalTasksCount > 0 ? (completedTasksCount / totalTasksCount) * 100 : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            <div className="mt-4 space-y-1.5">
              {tasks.slice(0, 3).map((task) => (
                <div
                  key={task.id}
                  className="flex items-center justify-between rounded-xl bg-canvas px-3 py-2 text-xs"
                >
                  <span
                    className={`truncate ${
                      task.is_completed ? 'line-through text-ink-subtle' : 'text-ink'
                    }`}
                  >
                    {task.title}
                  </span>
                  {task.reactions && task.reactions.length > 0 && (
                    <span className="ml-2 inline-flex items-center gap-0.5 text-terracotta">
                      <Heart className="h-3 w-3 fill-terracotta" />
                      {task.reactions.length}
                    </span>
                  )}
                </div>
              ))}
              {tasks.length === 0 && (
                <p className="text-xs text-ink-subtle">No tasks yet today. Add your first one!</p>
              )}
            </div>
          </div>

          {/* Today's Agenda Card */}
          <div className="surface-card p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  <Calendar className="h-4 w-4 text-sage-dark" />
                  Today’s Agenda
                </div>
                <Link
                  to="/calendar"
                  className="text-xs font-medium text-terracotta hover:text-terracotta-dark"
                >
                  Open calendar
                </Link>
              </div>

              <div className="mt-4 space-y-2.5">
                {todayEvents.length === 0 ? (
                  <p className="rounded-xl bg-canvas p-3.5 text-xs text-ink-muted">
                    Your shared schedule is open today. Plan a coffee date or study block!
                  </p>
                ) : (
                  todayEvents.slice(0, 4).map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-border/70 bg-canvas px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-ink">{ev.title}</p>
                        <p className="text-[11px] text-ink-muted">
                          {formatJakartaTime(ev.start_at)} – {formatJakartaTime(ev.end_at)} WIB
                        </p>
                      </div>
                      <span className="shrink-0 rounded-lg bg-white px-2 py-0.5 text-[10px] font-medium text-ink-muted border border-border">
                        {ev.is_shared ? 'Together' : ev.category}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Mood & Recent Activity Card */}
          <div className="surface-card p-5 space-y-5 md:col-span-2 lg:col-span-1">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  <Sparkles className="h-4 w-4 text-terracotta" />
                  Today’s Mood
                </div>
                <Link
                  to="/mood"
                  className="text-xs font-medium text-terracotta hover:text-terracotta-dark"
                >
                  Check in
                </Link>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2.5">
                {[
                  { label: firstName, mood: myTodayMood },
                  {
                    label: partner ? partner.full_name.split(' ')[0] : 'Partner',
                    mood: partnerTodayMood,
                  },
                ].map((entry) => {
                  const meta = MOOD_OPTIONS.find((m) => m.value === entry.mood?.mood);
                  return (
                    <div key={entry.label} className="rounded-xl bg-canvas p-3">
                      <p className="text-[11px] font-medium text-ink-subtle">{entry.label}</p>
                      {meta ? (
                        <p className="mt-1 text-sm font-semibold text-ink">
                          {meta.emoji} {meta.label}
                        </p>
                      ) : (
                        <p className="mt-1 text-xs text-ink-subtle">Not shared yet</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="border-t border-border pt-4">
              <div className="mb-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
                  <Clock className="h-3.5 w-3.5" />
                  Recent Activity
                </div>
                <Link
                  to="/activity"
                  className="text-xs font-medium text-terracotta hover:text-terracotta-dark"
                >
                  Timeline
                </Link>
              </div>
              <div className="space-y-2">
                {activities.length === 0 ? (
                  <p className="text-xs text-ink-subtle">Activity will appear here as you plan.</p>
                ) : (
                  activities.slice(0, 3).map((act) => (
                    <div key={act.id} className="flex items-center gap-2.5 text-xs">
                      <Avatar
                        name={getMemberName(act.user_id)}
                        url={getMemberAvatar(act.user_id)}
                        size="xs"
                      />
                      <p className="min-w-0 flex-1 truncate text-ink-muted">
                        <span className="font-medium text-ink">
                          {getMemberName(act.user_id).split(' ')[0]}
                        </span>{' '}
                        {act.description}
                      </p>
                      <span className="shrink-0 text-[10px] text-ink-subtle">
                        {formatRelativeTime(act.created_at)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
