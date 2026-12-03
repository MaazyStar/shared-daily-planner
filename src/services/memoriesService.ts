import { supabase } from '@/lib/supabase';
import type { MemoryItem } from '@/types/database';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_MEMORY_FILE_SIZE = 5 * 1024 * 1024; // 5MB

export function validateMemoryImage(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file type. Please use JPG, PNG, WebP, or GIF.';
  }
  if (file.size > MAX_MEMORY_FILE_SIZE) {
    return 'Image file is too large. Maximum size is 5 MB.';
  }
  return null;
}

export async function getMemorySignedUrl(imagePath: string): Promise<string | undefined> {
  const { data, error } = await supabase.storage
    .from('memories')
    .createSignedUrl(imagePath, 3600);
  if (error) return undefined;
  return data.signedUrl;
}

export async function fetchMemories(coupleId: string): Promise<MemoryItem[]> {
  const { data, error } = await supabase
    .from('memories')
    .select('*')
    .eq('couple_id', coupleId)
    .order('memory_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (error) throw new Error(error.message);
  const items = (data ?? []) as MemoryItem[];
  if (items.length === 0) return [];

  const paths = items.map((m) => m.image_path);
  const { data: signedList } = await supabase.storage
    .from('memories')
    .createSignedUrls(paths, 3600);

  const urlMap = new Map<string, string>();
  if (signedList) {
    for (const entry of signedList) {
      if (entry.path && entry.signedUrl) {
        urlMap.set(entry.path, entry.signedUrl);
      }
    }
  }

  return items.map((item) => ({
    ...item,
    signed_url: urlMap.get(item.image_path),
  }));
}

export async function uploadMemoryPhoto(
  coupleId: string,
  userId: string,
  file: File
): Promise<string> {
  const validationError = validateMemoryImage(file);
  if (validationError) throw new Error(validationError);

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${coupleId}/${userId}/${fileName}`;

  const { error } = await supabase.storage.from('memories').upload(path, file, {
    cacheControl: '3600',
    upsert: false,
  });
  if (error) throw new Error(error.message);

  return path;
}

export async function createMemory(payload: {
  couple_id: string;
  user_id: string;
  title: string;
  description?: string | null;
  image_path: string;
  memory_date: string;
  location?: string | null;
}): Promise<MemoryItem> {
  const { data, error } = await supabase
    .from('memories')
    .insert({
      ...payload,
      title: payload.title.trim(),
      description: payload.description?.trim() || null,
      location: payload.location?.trim() || null,
    })
    .select()
    .single();

  if (error) throw new Error(error.message);
  const item = data as MemoryItem;
  const signed_url = await getMemorySignedUrl(item.image_path);
  return { ...item, signed_url };
}

export async function updateMemory(
  memoryId: string,
  updates: {
    title?: string;
    description?: string | null;
    memory_date?: string;
    location?: string | null;
  }
): Promise<MemoryItem> {
  const { data, error } = await supabase
    .from('memories')
    .update(updates)
    .eq('id', memoryId)
    .select()
    .single();

  if (error) throw new Error(error.message);
  const item = data as MemoryItem;
  const signed_url = await getMemorySignedUrl(item.image_path);
  return { ...item, signed_url };
}

export async function deleteMemory(memory: MemoryItem): Promise<void> {
  const { error } = await supabase.from('memories').delete().eq('id', memory.id);
  if (error) throw new Error(error.message);

  // Clean up private storage object (ignore error if already deleted)
  await supabase.storage.from('memories').remove([memory.image_path]);
}
