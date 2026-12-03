import { supabase } from '@/lib/supabase';
import type { CalendarCategory, CalendarEvent } from '@/types/database';

export async function fetchCalendarEvents(coupleId: string): Promise<CalendarEvent[]> {
  const { data, error } = await supabase
    .from('calendar_events')
    .select('*')
    .eq('couple_id', coupleId)
    .order('start_at', { ascending: true });

  if (error) throw new Error(error.message);
  return (data ?? []) as CalendarEvent[];
}

export async function createCalendarEvent(payload: {
  couple_id: string;
  user_id: string;
  title: string;
  description?: string | null;
  category: CalendarCategory;
  start_at: string;
  end_at: string;
  is_shared: boolean;
}): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('calendar_events')
    .insert({
      ...payload,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as CalendarEvent;
}

export async function updateCalendarEvent(
  eventId: string,
  updates: {
    title?: string;
    description?: string | null;
    category?: CalendarCategory;
    start_at?: string;
    end_at?: string;
    is_shared?: boolean;
  }
): Promise<CalendarEvent> {
  const { data, error } = await supabase
    .from('calendar_events')
    .update(updates)
    .eq('id', eventId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as CalendarEvent;
}

export async function deleteCalendarEvent(eventId: string): Promise<void> {
  const { error } = await supabase.from('calendar_events').delete().eq('id', eventId);
  if (error) throw new Error(error.message);
}
