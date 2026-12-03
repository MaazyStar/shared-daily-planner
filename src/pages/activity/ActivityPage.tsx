import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Clock, Filter } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import { fetchActivityLogs } from '@/services/activityService';
import { formatJakartaDateTime, formatRelativeTime } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { CardSkeleton } from '@/components/common/Skeleton';
import type { ActivityLog } from '@/types/database';

const ACTIVITY_TYPE_FILTERS = [
  { value: 'all', label: 'All Types' },
  { value: 'task_completed', label: 'Tasks Completed' },
  { value: 'task_created', label: 'Tasks Added' },
  { value: 'task_reaction', label: 'Love Reactions' },
  { value: 'event_created', label: 'Calendar' },
  { value: 'mood_updated', label: 'Mood Updates' },
  { value: 'shared_note_updated', label: 'Shared Notes' },
  { value: 'memory_created', label: 'Memories' },
  { value: 'status_updated', label: 'Status' },
];

export const ActivityPage: React.FC = () => {
  const { user, partner, couple, members } = useAuth();
  const { showToast } = useToast();

  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [userFilter, setUserFilter] = useState<'all' | 'me' | 'partner'>('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const loadLogs = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const data = await fetchActivityLogs(couple.id, 120);
      setLogs(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load activity history.', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, showToast]);

  useEffect(() => {
    void loadLogs();
  }, [loadLogs]);

  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`activity-logs:${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'activity_logs',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          const incoming = payload.new as ActivityLog;
          setLogs((prev) => (prev.some((l) => l.id === incoming.id) ? prev : [incoming, ...prev]));
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id]);

  const filteredLogs = useMemo(() => {
    return logs.filter((log) => {
      if (userFilter === 'me' && log.user_id !== user?.id) return false;
      if (userFilter === 'partner' && (!partner || log.user_id !== partner.id)) return false;
      if (typeFilter !== 'all' && log.activity_type !== typeFilter) return false;
      return true;
    });
  }, [logs, userFilter, typeFilter, user?.id, partner]);

  const getMember = (uid: string) => members.find((m) => m.user_id === uid)?.profile;

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Activity History</h1>
          <p className="text-sm text-ink-muted">
            A real-time timeline recorded securely on the server as you both plan and celebrate.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-border bg-white p-1">
            {[
              { value: 'all', label: 'Both' },
              { value: 'me', label: 'You' },
              { value: 'partner', label: partner?.full_name.split(' ')[0] || 'Partner' },
            ].map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setUserFilter(opt.value as 'all' | 'me' | 'partner')}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  userFilter === opt.value
                    ? 'bg-blush-soft text-terracotta-dark'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs">
            <Filter className="h-3.5 w-3.5 text-ink-muted" />
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-transparent text-xs font-medium text-ink focus:outline-none"
              aria-label="Filter by activity type"
            >
              {ACTIVITY_TYPE_FILTERS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <CardSkeleton />
      ) : filteredLogs.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No matching activity yet"
          description="Your completed tasks, moods, notes, and memories will automatically appear on this timeline."
        />
      ) : (
        <div className="surface-card p-5 sm:p-6">
          <div className="relative space-y-5 before:absolute before:bottom-2 before:left-4 before:top-2 before:w-px before:bg-border">
            {filteredLogs.map((log) => {
              const member = getMember(log.user_id);
              return (
                <div key={log.id} className="relative flex items-start gap-4 pl-10">
                  <div className="absolute left-0 top-0.5 rounded-full bg-white p-0.5">
                    <Avatar name={member?.full_name} url={member?.avatar_url} size="sm" />
                  </div>
                  <div className="min-w-0 flex-1 rounded-2xl border border-border/70 bg-canvas/60 px-4 py-3">
                    <p className="text-sm text-ink">
                      <span className="font-semibold">
                        {member?.full_name || 'Member'}
                      </span>{' '}
                      <span className="text-ink-muted">{log.description}</span>
                    </p>
                    <p className="mt-1 text-[11px] text-ink-subtle">
                      {formatRelativeTime(log.created_at)} •{' '}
                      {formatJakartaDateTime(log.created_at)} WIB
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
