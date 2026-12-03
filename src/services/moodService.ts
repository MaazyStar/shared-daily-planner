import { supabase } from '@/lib/supabase';
import type { DailyMood, MoodType } from '@/types/database';
import { getJakartaDateString } from '@/utils/date';

export async function fetchMoods(coupleId: string, limit = 60): Promise<DailyMood[]> {
  const { data, error } = await supabase
    .from('daily_moods')
    .select('*')
    .eq('couple_id', coupleId)
    .order('mood_date', { ascending: false })
    .order('updated_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(error.message);
  return (data ?? []) as DailyMood[];
}

export async function upsertTodayMood(payload: {
  couple_id: string;
  user_id: string;
  mood: MoodType;
  note?: string;
  mood_date?: string;
}): Promise<DailyMood> {
  const moodDate = payload.mood_date ?? getJakartaDateString();
  const { data, error } = await supabase
    .from('daily_moods')
    .upsert(
      {
        couple_id: payload.couple_id,
        user_id: payload.user_id,
        mood: payload.mood,
        note: payload.note?.trim() || null,
        mood_date: moodDate,
      },
      { onConflict: 'user_id,mood_date' }
    )
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as DailyMood;
}
