import { supabase } from '@/lib/supabase';
import type { TaskItem, TaskPriority, TaskReaction } from '@/types/database';

export async function fetchTasks(coupleId: string): Promise<TaskItem[]> {
  const { data: tasksData, error: tasksError } = await supabase
    .from('tasks')
    .select('*')
    .eq('couple_id', coupleId)
    .order('is_completed', { ascending: true })
    .order('created_at', { ascending: false });

  if (tasksError) throw new Error(tasksError.message);

  const tasks = (tasksData ?? []) as TaskItem[];
  if (tasks.length === 0) return [];

  const taskIds = tasks.map((t) => t.id);
  const { data: reactionsData, error: reactionsError } = await supabase
    .from('task_reactions')
    .select('*')
    .in('task_id', taskIds);

  if (reactionsError) throw new Error(reactionsError.message);

  const reactionsByTask = new Map<string, TaskReaction[]>();
  for (const r of (reactionsData ?? []) as TaskReaction[]) {
    const list = reactionsByTask.get(r.task_id) ?? [];
    list.push(r);
    reactionsByTask.set(r.task_id, list);
  }

  return tasks.map((t) => ({
    ...t,
    reactions: reactionsByTask.get(t.id) ?? [],
  }));
}

export async function createTask(payload: {
  couple_id: string;
  user_id: string;
  title: string;
  description?: string;
  deadline?: string | null;
  priority: TaskPriority;
}): Promise<TaskItem> {
  const { data, error } = await supabase
    .from('tasks')
    .insert({
      couple_id: payload.couple_id,
      user_id: payload.user_id,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      deadline: payload.deadline || null,
      priority: payload.priority,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return { ...(data as TaskItem), reactions: [] };
}

export async function updateTask(
  taskId: string,
  updates: {
    title?: string;
    description?: string | null;
    deadline?: string | null;
    priority?: TaskPriority;
  }
): Promise<TaskItem> {
  const { data, error } = await supabase
    .from('tasks')
    .update(updates)
    .eq('id', taskId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as TaskItem;
}

export async function toggleTaskCompletion(taskId: string, nextCompleted: boolean): Promise<TaskItem> {
  const { data, error } = await supabase
    .from('tasks')
    .update({
      is_completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq('id', taskId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as TaskItem;
}

export async function deleteTask(taskId: string): Promise<void> {
  const { error } = await supabase.from('tasks').delete().eq('id', taskId);
  if (error) throw new Error(error.message);
}

export async function toggleHeartReaction(
  taskId: string,
  userId: string,
  existingReactionId?: string
): Promise<'added' | 'removed'> {
  if (existingReactionId) {
    const { error } = await supabase
      .from('task_reactions')
      .delete()
      .eq('id', existingReactionId)
      .eq('user_id', userId);
    if (error) throw new Error(error.message);
    return 'removed';
  }

  const { error } = await supabase.from('task_reactions').insert({
    task_id: taskId,
    user_id: userId,
    reaction_type: 'heart',
  });
  if (error) throw new Error(error.message);
  return 'added';
}
