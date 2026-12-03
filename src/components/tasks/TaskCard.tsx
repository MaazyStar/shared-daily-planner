import React, { useState } from 'react';
import { CalendarClock, Check, Heart, Pencil, Trash2 } from 'lucide-react';
import type { TaskItem } from '@/types/database';
import { TASK_PRIORITY_STYLES } from '@/utils/constants';
import { formatJakartaDateTime } from '@/utils/date';

interface TaskCardProps {
  task: TaskItem;
  isOwner: boolean;
  currentUserId: string;
  onToggleComplete: (task: TaskItem) => void;
  onEdit: (task: TaskItem) => void;
  onDelete: (task: TaskItem) => void;
  onToggleHeart: (task: TaskItem) => void;
}

export const TaskCard: React.FC<TaskCardProps> = ({
  task,
  isOwner,
  currentUserId,
  onToggleComplete,
  onEdit,
  onDelete,
  onToggleHeart,
}) => {
  const [popping, setPopping] = useState(false);

  const reactions = task.reactions ?? [];
  const myReaction = reactions.find((r) => r.user_id === currentUserId);
  const priorityStyle = TASK_PRIORITY_STYLES[task.priority];

  const handleHeartClick = () => {
    setPopping(true);
    window.setTimeout(() => setPopping(false), 380);
    onToggleHeart(task);
  };

  return (
    <div
      className={`group rounded-2xl border p-4 transition-all ${
        task.is_completed
          ? 'border-border/70 bg-canvas/70'
          : 'border-border bg-white shadow-xs hover:shadow-soft'
      }`}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          disabled={!isOwner}
          onClick={() => onToggleComplete(task)}
          aria-label={task.is_completed ? 'Mark task incomplete' : 'Mark task complete'}
          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-all ${
            task.is_completed
              ? 'border-sage-dark bg-sage-dark text-white'
              : isOwner
              ? 'border-stone-300 bg-white hover:border-terracotta'
              : 'border-stone-200 bg-muted/50 cursor-default'
          }`}
        >
          {task.is_completed && <Check className="h-3.5 w-3.5" />}
        </button>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3
              className={`text-sm font-medium leading-snug ${
                task.is_completed ? 'line-through text-ink-subtle' : 'text-ink'
              }`}
            >
              {task.title}
            </h3>
            <span
              className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold ${priorityStyle.badge}`}
            >
              {priorityStyle.label}
            </span>
          </div>

          {task.description && (
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">{task.description}</p>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-subtle">
              {task.deadline && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-muted/70 px-2 py-0.5 text-ink-muted">
                  <CalendarClock className="h-3 w-3" />
                  {formatJakartaDateTime(task.deadline)} WIB
                </span>
              )}
            </div>

            <div className="flex items-center gap-1">
              {task.is_completed && (
                <button
                  type="button"
                  onClick={handleHeartClick}
                  title={myReaction ? 'Remove love reaction' : 'Send love reaction'}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-medium transition-all ${
                    myReaction
                      ? 'border-blush bg-blush-soft text-terracotta-dark'
                      : 'border-border bg-white text-ink-muted hover:border-blush hover:text-terracotta'
                  }`}
                >
                  <Heart
                    className={`h-3.5 w-3.5 transition-transform ${
                      myReaction ? 'fill-terracotta text-terracotta' : ''
                    } ${popping ? 'animate-heart-pop' : ''}`}
                  />
                  {reactions.length > 0 && <span>{reactions.length}</span>}
                </button>
              )}

              {isOwner && (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit(task)}
                    className="rounded-lg p-1.5 text-ink-subtle opacity-100 transition-colors hover:bg-muted hover:text-ink sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="Edit task"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(task)}
                    className="rounded-lg p-1.5 text-ink-subtle opacity-100 transition-colors hover:bg-blush-soft hover:text-terracotta-dark sm:opacity-0 sm:group-hover:opacity-100"
                    aria-label="Delete task"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
