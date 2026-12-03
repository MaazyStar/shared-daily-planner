import { supabase } from '@/lib/supabase';
import type { PersonalNote, SharedNote } from '@/types/database';

export async function fetchPersonalNotes(userId: string): Promise<PersonalNote[]> {
  const { data, error } = await supabase
    .from('personal_notes')
    .select('*')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as PersonalNote[];
}

export async function createPersonalNote(userId: string, title = 'Untitled Note', content = ''): Promise<PersonalNote> {
  const { data, error } = await supabase
    .from('personal_notes')
    .insert({ user_id: userId, title, content })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as PersonalNote;
}

export async function updatePersonalNote(
  noteId: string,
  updates: { title?: string; content?: string }
): Promise<PersonalNote> {
  const { data, error } = await supabase
    .from('personal_notes')
    .update(updates)
    .eq('id', noteId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as PersonalNote;
}

export async function deletePersonalNote(noteId: string): Promise<void> {
  const { error } = await supabase.from('personal_notes').delete().eq('id', noteId);
  if (error) throw new Error(error.message);
}

export async function fetchSharedNotes(coupleId: string): Promise<SharedNote[]> {
  const { data, error } = await supabase
    .from('shared_notes')
    .select('*')
    .eq('couple_id', coupleId)
    .order('updated_at', { ascending: false });

  if (error) throw new Error(error.message);
  return (data ?? []) as SharedNote[];
}

export async function createSharedNote(
  coupleId: string,
  userId: string,
  title = 'Untitled Shared Note',
  content = ''
): Promise<SharedNote> {
  const { data, error } = await supabase
    .from('shared_notes')
    .insert({ couple_id: coupleId, user_id: userId, title, content })
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as SharedNote;
}

export async function updateSharedNote(
  noteId: string,
  updates: { title?: string; content?: string }
): Promise<SharedNote> {
  const { data, error } = await supabase
    .from('shared_notes')
    .update(updates)
    .eq('id', noteId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  return data as SharedNote;
}

export async function deleteSharedNote(noteId: string): Promise<void> {
  const { error } = await supabase.from('shared_notes').delete().eq('id', noteId);
  if (error) throw new Error(error.message);
}
