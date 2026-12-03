import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, Filter, Plus } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import {
  createTask,
  deleteTask,
  fetchTasks,
  toggleHeartReaction,
  toggleTaskCompletion,
  updateTask,
} from '@/services/tasksService';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import { Modal } from '@/components/common/Modal';
import { CardSkeleton } from '@/components/common/Skeleton';
import { TaskCard } from '@/components/tasks/TaskCard';
import type { TaskItem, TaskPriority, TaskReaction } from '@/types/database';

type StatusFilter = 'all' | 'active' | 'completed';
type PriorityFilter = 'all' | TaskPriority;

export const TasksPage: React.FC = () => {
  const { user, profile, partner, couple } = useAuth();
  const { showToast } = useToast();

  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('Medium');
  const [saving, setSaving] = useState(false);

  const loadTasks = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const data = await fetchTasks(couple.id);
      setTasks(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load tasks', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, showToast]);

  useEffect(() => {
    void loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    if (!couple?.id) return;

    const channel = supabase
      .channel(`tasks-sync:${couple.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'tasks', filter: `couple_id=eq.${couple.id}` },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const incoming = { ...(payload.new as TaskItem), reactions: [] };
            setTasks((prev) =>
              prev.some((t) => t.id === incoming.id) ? prev : [incoming, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const updated = payload.new as TaskItem;
            setTasks((prev) =>
              prev.map((t) =>
                t.id === updated.id ? { ...updated, reactions: t.reactions ?? [] } : t
              )
            );
          } else if (payload.eventType === 'DELETE') {
            const deleted = payload.old as { id: string };
            setTasks((prev) => prev.filter((t) => t.id !== deleted.id));
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'task_reactions' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const reaction = payload.new as TaskReaction;
            setTasks((prev) =>
              prev.map((t) => {
                if (t.id !== reaction.task_id) return t;
                const existing = t.reactions ?? [];
                if (existing.some((r) => r.id === reaction.id)) return t;
                return { ...t, reactions: [...existing, reaction] };
              })
            );
          } else if (payload.eventType === 'DELETE') {
            const oldReaction = payload.old as { id: string; task_id?: string };
            setTasks((prev) =>
              prev.map((t) => ({
                ...t,
                reactions: (t.reactions ?? []).filter((r) => r.id !== oldReaction.id),
              }))
            );
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id]);

  const openCreateModal = () => {
    setEditingTask(null);
    setTitle('');
    setDescription('');
    setDeadline('');
    setPriority('Medium');
    setModalOpen(true);
  };

  const openEditModal = (task: TaskItem) => {
    setEditingTask(task);
    setTitle(task.title);
    setDescription(task.description ?? '');
    setDeadline(task.deadline ? task.deadline.slice(0, 16) : '');
    setPriority(task.priority);
    setModalOpen(true);
  };

  const handleSaveTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple?.id || !user?.id || !title.trim()) return;
    setSaving(true);
    try {
      const isoDeadline = deadline ? new Date(deadline).toISOString() : null;
      if (editingTask) {
        const updated = await updateTask(editingTask.id, {
          title: title.trim(),
          description: description.trim() || null,
          deadline: isoDeadline,
          priority,
        });
        setTasks((prev) =>
          prev.map((t) =>
            t.id === updated.id ? { ...updated, reactions: t.reactions ?? [] } : t
          )
        );
        showToast('Task updated.', { variant: 'success' });
      } else {
        const created = await createTask({
          couple_id: couple.id,
          user_id: user.id,
          title: title.trim(),
          description,
          deadline: isoDeadline,
          priority,
        });
        setTasks((prev) => (prev.some((t) => t.id === created.id) ? prev : [created, ...prev]));
        showToast('Task added!', { variant: 'success' });
      }
      setModalOpen(false);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save task.', {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleComplete = async (task: TaskItem) => {
    if (task.user_id !== user?.id) return;
    const nextState = !task.is_completed;
    try {
      const updated = await toggleTaskCompletion(task.id, nextState);
      setTasks((prev) =>
        prev.map((t) => (t.id === updated.id ? { ...updated, reactions: t.reactions ?? [] } : t))
      );
      if (nextState) {
        showToast('Task completed! Your partner can send a heart.', { variant: 'success' });
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update task.', {
        variant: 'error',
      });
    }
  };

  const handleDeleteTask = async (task: TaskItem) => {
    if (task.user_id !== user?.id) return;
    try {
      await deleteTask(task.id);
      setTasks((prev) => prev.filter((t) => t.id !== task.id));
      showToast('Task deleted.', { variant: 'info' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete task.', {
        variant: 'error',
      });
    }
  };

  const handleToggleHeart = async (task: TaskItem) => {
    if (!user?.id) return;
    const existing = (task.reactions ?? []).find((r) => r.user_id === user.id);
    try {
      await toggleHeartReaction(task.id, user.id, existing?.id);
      await loadTasks();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not update reaction.', {
        variant: 'error',
      });
    }
  };

  const filterTasks = useCallback(
    (list: TaskItem[]) =>
      list.filter((t) => {
        if (statusFilter === 'active' && t.is_completed) return false;
        if (statusFilter === 'completed' && !t.is_completed) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        return true;
      }),
    [statusFilter, priorityFilter]
  );

  const myAllTasks = useMemo(
    () => tasks.filter((t) => t.user_id === user?.id),
    [tasks, user?.id]
  );
  const partnerAllTasks = useMemo(
    () => (partner ? tasks.filter((t) => t.user_id === partner.id) : []),
    [tasks, partner]
  );

  const myFiltered = useMemo(() => filterTasks(myAllTasks), [filterTasks, myAllTasks]);
  const partnerFiltered = useMemo(
    () => filterTasks(partnerAllTasks),
    [filterTasks, partnerAllTasks]
  );

  const myFirstName = profile?.full_name?.split(' ')[0] || 'My';
  const partnerFirstName = partner?.full_name?.split(' ')[0] || 'Partner';

  const renderColumn = (
    ownerName: string,
    avatarUrl: string | null | undefined,
    allItems: TaskItem[],
    visibleItems: TaskItem[],
    isMine: boolean
  ) => {
    const done = allItems.filter((t) => t.is_completed).length;
    const remaining = allItems.length - done;
    const pct = allItems.length > 0 ? Math.round((done / allItems.length) * 100) : 0;

    return (
      <div className="surface-card p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Avatar
              name={ownerName}
              url={avatarUrl}
              size="md"
              ringColor={isMine ? 'terracotta' : 'sage'}
            />
            <div>
              <h2 className="text-base font-semibold text-ink">{ownerName}’s Tasks</h2>
              <p className="text-xs text-ink-muted">
                {done} completed • {remaining} remaining
              </p>
            </div>
          </div>
          {isMine && (
            <button type="button" onClick={openCreateModal} className="btn-primary px-3 py-2 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Add Task
            </button>
          )}
        </div>

        <div>
          <div className="mb-1 flex justify-between text-[11px] font-medium text-ink-subtle">
            <span>Daily progress</span>
            <span>{pct}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                isMine ? 'bg-terracotta' : 'bg-sage-dark'
              }`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <div className="space-y-2.5">
          {visibleItems.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title={isMine ? 'No tasks match your filter' : `No tasks from ${ownerName} yet`}
              description={
                isMine
                  ? 'Add a task to share your focus for today.'
                  : 'Tasks your partner creates will show up here in real time.'
              }
            />
          ) : (
            visibleItems.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                isOwner={isMine}
                currentUserId={user?.id || ''}
                onToggleComplete={handleToggleComplete}
                onEdit={openEditModal}
                onDelete={handleDeleteTask}
                onToggleHeart={handleToggleHeart}
              />
            ))
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-serif text-3xl text-ink">Daily Tasks</h1>
          <p className="text-sm text-ink-muted">
            Stay aligned on today’s priorities and celebrate each completed step with a ❤️.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-white p-1">
            {(['all', 'active', 'completed'] as StatusFilter[]).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setStatusFilter(f)}
                className={`rounded-lg px-2.5 py-1 text-xs font-medium capitalize transition-colors ${
                  statusFilter === f
                    ? 'bg-blush-soft text-terracotta-dark'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-white px-2.5 py-1.5 text-xs text-ink-muted">
            <Filter className="h-3.5 w-3.5" />
            <select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value as PriorityFilter)}
              className="bg-transparent text-xs font-medium text-ink focus:outline-none"
              aria-label="Filter by priority"
            >
              <option value="all">All Priorities</option>
              <option value="High">High</option>
              <option value="Medium">Medium</option>
              <option value="Low">Low</option>
            </select>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <CardSkeleton />
          <CardSkeleton />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {renderColumn(myFirstName, profile?.avatar_url, myAllTasks, myFiltered, true)}
          {renderColumn(
            partnerFirstName,
            partner?.avatar_url,
            partnerAllTasks,
            partnerFiltered,
            false
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTask ? 'Edit Task' : 'New Daily Task'}
        subtitle="Your partner can view your list and react with ❤️ once completed."
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Finish design review"
              className="input-field"
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Description (optional)
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Any details or gentle reminders..."
              className="input-field resize-none"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="input-field"
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Deadline (optional)
              </label>
              <input
                type="datetime-local"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="input-field"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setModalOpen(false)} className="btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Add Task'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
