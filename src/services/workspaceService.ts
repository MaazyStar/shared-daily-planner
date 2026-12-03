import { supabase } from '@/lib/supabase';
import type { ActivityStatusType, Profile } from '@/types/database';

export async function createCoupleWorkspace(name: string): Promise<string> {
  const { data, error } = await supabase.rpc('create_couple_workspace', {
    workspace_name: name,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function createCoupleInvitation(expiresInHours = 48): Promise<{
  invitation_id: string;
  code: string;
  expires_at: string;
}> {
  const { data, error } = await supabase.rpc('create_couple_invitation', {
    expires_in_hours: expiresInHours,
  });
  if (error) throw new Error(error.message);
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error('Failed to generate invitation code.');
  return row;
}

export async function acceptCoupleInvitation(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('accept_couple_invitation', {
    invite_code: code,
  });
  if (error) throw new Error(error.message);
  return data as string;
}

export async function updateCoupleName(coupleId: string, name: string): Promise<void> {
  const { error } = await supabase
    .from('couples')
    .update({ name: name.trim() })
    .eq('id', coupleId);
  if (error) throw new Error(error.message);
}

export async function updateMyActivityStatus(
  coupleId: string,
  userId: string,
  status: ActivityStatusType
): Promise<void> {
  const { error } = await supabase.from('activity_status').upsert(
    {
      couple_id: coupleId,
      user_id: userId,
      status,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'couple_id,user_id' }
  );
  if (error) throw new Error(error.message);
}

export async function updateProfileDetails(
  userId: string,
  updates: { full_name?: string; username?: string; avatar_url?: string | null }
): Promise<Profile> {
  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', userId)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data as Profile;
}

export async function uploadAvatarFile(userId: string, file: File): Promise<string> {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    throw new Error('Please choose a JPG, PNG, or WebP image.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Avatar image must be smaller than 2 MB.');
  }

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
  const filePath = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true });

  if (uploadError) throw new Error(uploadError.message);

  const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
  return data.publicUrl;
}
