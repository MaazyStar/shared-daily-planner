-- ============================================================================
-- Shared Daily Planner - Complete Supabase PostgreSQL Schema, RLS, Storage & Triggers
-- Run this script in Supabase SQL Editor (or apply via supabase/migrations).
-- ============================================================================

-- 1. Extensions
create extension if not exists pgcrypto with schema extensions;

-- 2. Utility Trigger Function for updated_at
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 3. Core Tables
-- ============================================================================

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  username text not null unique,
  avatar_url text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.couples (
  id uuid primary key default gen_random_uuid(),
  name text not null default 'Our Little Space',
  created_at timestamptz not null default now()
);

create table if not exists public.couple_members (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  constraint couple_members_one_active_couple_per_user unique (user_id),
  constraint couple_members_unique_pair unique (couple_id, user_id)
);

create table if not exists public.couple_invitations (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  invited_by uuid not null references public.profiles(id) on delete cascade,
  invitation_code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_status (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'Available'
    check (status in ('Working', 'Studying', 'Resting', 'Eating', 'Sleeping', 'Available')),
  updated_at timestamptz not null default now(),
  constraint activity_status_unique_member unique (couple_id, user_id)
);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  deadline timestamptz,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High')),
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.task_reactions (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reaction_type text not null default 'heart' check (reaction_type in ('heart')),
  created_at timestamptz not null default now(),
  constraint task_reactions_unique_user_reaction unique (task_id, user_id, reaction_type)
);

create table if not exists public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  category text not null default 'Personal'
    check (category in ('Personal', 'Work', 'Study', 'Date', 'Important', 'Other')),
  start_at timestamptz not null,
  end_at timestamptz not null,
  is_shared boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint calendar_events_valid_range check (end_at >= start_at)
);

create table if not exists public.daily_moods (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  mood text not null
    check (mood in ('Happy', 'Loved', 'Excited', 'Calm', 'Tired', 'Sad', 'Stressed', 'Anxious')),
  note text,
  mood_date date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint daily_moods_one_per_day unique (user_id, mood_date)
);

create table if not exists public.personal_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled Note',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.shared_notes (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null default 'Untitled Shared Note',
  content text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  description text,
  image_path text not null,
  memory_date date not null,
  location text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  activity_type text not null,
  description text not null,
  related_item_id uuid,
  created_at timestamptz not null default now()
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  couple_id uuid not null references public.couples(id) on delete cascade,
  recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  message text not null,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- 4. Indexes
-- ============================================================================

create index if not exists idx_couple_members_couple_id on public.couple_members(couple_id);
create index if not exists idx_couple_invitations_couple_id on public.couple_invitations(couple_id);
create index if not exists idx_activity_status_couple_id on public.activity_status(couple_id);
create index if not exists idx_tasks_couple_id_created on public.tasks(couple_id, created_at desc);
create index if not exists idx_tasks_user_id on public.tasks(user_id);
create index if not exists idx_task_reactions_task_id on public.task_reactions(task_id);
create index if not exists idx_calendar_events_couple_start on public.calendar_events(couple_id, start_at);
create index if not exists idx_daily_moods_couple_date on public.daily_moods(couple_id, mood_date desc);
create index if not exists idx_personal_notes_user_updated on public.personal_notes(user_id, updated_at desc);
create index if not exists idx_shared_notes_couple_updated on public.shared_notes(couple_id, updated_at desc);
create index if not exists idx_memories_couple_date on public.memories(couple_id, memory_date desc);
create index if not exists idx_activity_logs_couple_created on public.activity_logs(couple_id, created_at desc);
create index if not exists idx_notifications_recipient_created on public.notifications(recipient_id, is_read, created_at desc);

-- ============================================================================
-- 5. Updated_at Triggers
-- ============================================================================

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at before update on public.profiles
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_activity_status_updated_at on public.activity_status;
create trigger trg_activity_status_updated_at before update on public.activity_status
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_tasks_updated_at on public.tasks;
create trigger trg_tasks_updated_at before update on public.tasks
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_calendar_events_updated_at on public.calendar_events;
create trigger trg_calendar_events_updated_at before update on public.calendar_events
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_daily_moods_updated_at on public.daily_moods;
create trigger trg_daily_moods_updated_at before update on public.daily_moods
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_personal_notes_updated_at on public.personal_notes;
create trigger trg_personal_notes_updated_at before update on public.personal_notes
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_shared_notes_updated_at on public.shared_notes;
create trigger trg_shared_notes_updated_at before update on public.shared_notes
  for each row execute function public.handle_updated_at();

drop trigger if exists trg_memories_updated_at on public.memories;
create trigger trg_memories_updated_at before update on public.memories
  for each row execute function public.handle_updated_at();

-- ============================================================================
-- 6. Non-Recursive RLS Security Helpers (fixed search_path)
-- ============================================================================

create or replace function public.get_my_couple_id()
returns uuid
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select couple_id
  from public.couple_members
  where user_id = auth.uid()
  limit 1;
$$;

revoke all on function public.get_my_couple_id() from public;
grant execute on function public.get_my_couple_id() to authenticated;

create or replace function public.is_couple_member(target_couple_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.couple_members
    where couple_id = target_couple_id
      and user_id = auth.uid()
  );
$$;

revoke all on function public.is_couple_member(uuid) from public;
grant execute on function public.is_couple_member(uuid) to authenticated;

-- ============================================================================
-- 7. Max 2 Members Constraint Trigger
-- ============================================================================

create or replace function public.enforce_max_two_couple_members()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  member_count int;
begin
  perform 1 from public.couples where id = new.couple_id for update;

  select count(*) into member_count
  from public.couple_members
  where couple_id = new.couple_id;

  if member_count >= 2 then
    raise exception 'This couple workspace already has the maximum of 2 members.';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_max_two_members on public.couple_members;
create trigger trg_enforce_max_two_members
  before insert on public.couple_members
  for each row execute function public.enforce_max_two_couple_members();

-- ============================================================================
-- 8. Auto-create Profile on Signup
-- ============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  base_username text;
  final_username text;
  display_name text;
begin
  display_name := coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1));
  base_username := lower(regexp_replace(coalesce(nullif(trim(new.raw_user_meta_data ->> 'username'), ''), split_part(new.email, '@', 1)), '[^a-zA-Z0-9_]', '', 'g'));
  if length(base_username) < 3 then
    base_username := 'user_' || substr(replace(new.id::text, '-', ''), 1, 6);
  end if;

  final_username := base_username;
  if exists (select 1 from public.profiles where username = final_username) then
    final_username := base_username || '_' || substr(replace(new.id::text, '-', ''), 1, 4);
  end if;

  insert into public.profiles (id, full_name, username, email, avatar_url)
  values (
    new.id,
    display_name,
    final_username,
    new.email,
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do update
    set email = excluded.email;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 9. Couple Workspace & Invitation RPC Functions
-- ============================================================================

create or replace function public.create_couple_workspace(workspace_name text default 'Our Little Space')
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  current_uid uuid := auth.uid();
  existing_couple uuid;
  new_couple_id uuid;
  clean_name text;
begin
  if current_uid is null then
    raise exception 'Authentication required.';
  end if;

  select couple_id into existing_couple
  from public.couple_members
  where user_id = current_uid;

  if existing_couple is not null then
    raise exception 'You are already part of a couple workspace.';
  end if;

  clean_name := coalesce(nullif(trim(workspace_name), ''), 'Our Little Space');

  insert into public.couples (name)
  values (clean_name)
  returning id into new_couple_id;

  insert into public.couple_members (couple_id, user_id)
  values (new_couple_id, current_uid);

  insert into public.activity_status (couple_id, user_id, status)
  values (new_couple_id, current_uid, 'Available')
  on conflict (couple_id, user_id) do nothing;

  insert into public.activity_logs (couple_id, user_id, activity_type, description, related_item_id)
  values (new_couple_id, current_uid, 'workspace_created', 'created the shared workspace "' || clean_name || '"', new_couple_id);

  return new_couple_id;
end;
$$;

revoke all on function public.create_couple_workspace(text) from public;
grant execute on function public.create_couple_workspace(text) to authenticated;

create or replace function public.create_couple_invitation(expires_in_hours int default 48)
returns table (invitation_id uuid, code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  current_uid uuid := auth.uid();
  my_couple uuid;
  member_count int;
  raw_code text;
  code_hash text;
  exp_time timestamptz;
  inv_id uuid;
begin
  if current_uid is null then
    raise exception 'Authentication required.';
  end if;

  select couple_id into my_couple
  from public.couple_members
  where user_id = current_uid;

  if my_couple is null then
    raise exception 'Create a workspace before generating an invitation.';
  end if;

  select count(*) into member_count
  from public.couple_members
  where couple_id = my_couple;

  if member_count >= 2 then
    raise exception 'Your workspace already has 2 members.';
  end if;

  -- Invalidate previous unused invitations from this user for cleanliness
  delete from public.couple_invitations
  where couple_id = my_couple and used_at is null;

  raw_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8));
  code_hash := encode(extensions.digest(raw_code, 'sha256'), 'hex');
  exp_time := now() + make_interval(hours => greatest(1, least(expires_in_hours, 168)));

  insert into public.couple_invitations (couple_id, invited_by, invitation_code_hash, expires_at)
  values (my_couple, current_uid, code_hash, exp_time)
  returning id into inv_id;

  return query select inv_id, raw_code, exp_time;
end;
$$;

revoke all on function public.create_couple_invitation(int) from public;
grant execute on function public.create_couple_invitation(int) to authenticated;

create or replace function public.accept_couple_invitation(invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public, extensions, pg_temp
as $$
declare
  current_uid uuid := auth.uid();
  normalized_code text;
  code_hash text;
  inv_record record;
  existing_couple uuid;
  partner_name text;
begin
  if current_uid is null then
    raise exception 'Authentication required.';
  end if;

  select couple_id into existing_couple
  from public.couple_members
  where user_id = current_uid;

  if existing_couple is not null then
    raise exception 'You already belong to a couple workspace.';
  end if;

  normalized_code := upper(regexp_replace(trim(coalesce(invite_code, '')), '[^A-Z0-9]', '', 'g'));
  if length(normalized_code) < 6 then
    raise exception 'Invalid invitation code format.';
  end if;

  code_hash := encode(extensions.digest(normalized_code, 'sha256'), 'hex');

  select * into inv_record
  from public.couple_invitations
  where invitation_code_hash = code_hash
  for update;

  if inv_record is null then
    raise exception 'Invitation code not found.';
  end if;

  if inv_record.used_at is not null then
    raise exception 'This invitation code has already been used.';
  end if;

  if inv_record.expires_at <= now() then
    raise exception 'This invitation code has expired.';
  end if;

  if inv_record.invited_by = current_uid then
    raise exception 'You cannot accept your own invitation.';
  end if;

  insert into public.couple_members (couple_id, user_id)
  values (inv_record.couple_id, current_uid);

  update public.couple_invitations
  set used_at = now()
  where id = inv_record.id;

  insert into public.activity_status (couple_id, user_id, status)
  values (inv_record.couple_id, current_uid, 'Available')
  on conflict (couple_id, user_id) do nothing;

  select full_name into partner_name from public.profiles where id = current_uid;

  insert into public.activity_logs (couple_id, user_id, activity_type, description, related_item_id)
  values (inv_record.couple_id, current_uid, 'member_joined', 'joined the couple workspace', inv_record.couple_id);

  insert into public.notifications (couple_id, recipient_id, actor_id, type, message)
  values (
    inv_record.couple_id,
    inv_record.invited_by,
    current_uid,
    'partner_joined',
    coalesce(nullif(partner_name, ''), 'Your partner') || ' joined your Shared Daily Planner!'
  );

  return inv_record.couple_id;
end;
$$;

revoke all on function public.accept_couple_invitation(text) from public;
grant execute on function public.accept_couple_invitation(text) to authenticated;

-- ============================================================================
-- 10. Server-Side Activity Logging & Notifications Triggers
-- ============================================================================

create or replace function public.log_activity_and_notify(
  p_couple_id uuid,
  p_actor_id uuid,
  p_activity_type text,
  p_description text,
  p_related_item_id uuid,
  p_notif_type text default null,
  p_notif_message text default null,
  p_explicit_recipient uuid default null
)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_recipient uuid;
begin
  insert into public.activity_logs (couple_id, user_id, activity_type, description, related_item_id)
  values (p_couple_id, p_actor_id, p_activity_type, p_description, p_related_item_id);

  if p_notif_type is not null and p_notif_message is not null then
    if p_explicit_recipient is not null and p_explicit_recipient <> p_actor_id then
      v_recipient := p_explicit_recipient;
    else
      select user_id into v_recipient
      from public.couple_members
      where couple_id = p_couple_id
        and user_id <> p_actor_id
      limit 1;
    end if;

    if v_recipient is not null then
      insert into public.notifications (couple_id, recipient_id, actor_id, type, message)
      values (p_couple_id, v_recipient, p_actor_id, p_notif_type, p_notif_message);
    end if;
  end if;
end;
$$;

create or replace function public.trg_fn_tasks_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  select full_name into actor_name from public.profiles where id = new.user_id;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');

  if tg_op = 'INSERT' then
    perform public.log_activity_and_notify(
      new.couple_id,
      new.user_id,
      'task_created',
      'added task "' || new.title || '"',
      new.id,
      null,
      null
    );
  elsif tg_op = 'UPDATE' and old.is_completed = false and new.is_completed = true then
    perform public.log_activity_and_notify(
      new.couple_id,
      new.user_id,
      'task_completed',
      'completed task "' || new.title || '"',
      new.id,
      'task_completed',
      actor_name || ' completed "' || new.title || '"'
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_tasks_activity on public.tasks;
create trigger trg_tasks_activity
  after insert or update on public.tasks
  for each row execute function public.trg_fn_tasks_activity();

create or replace function public.trg_fn_task_reaction_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  task_rec record;
  actor_name text;
begin
  select id, couple_id, user_id, title into task_rec
  from public.tasks
  where id = new.task_id;

  if task_rec is null then
    return new;
  end if;

  select full_name into actor_name from public.profiles where id = new.user_id;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');

  perform public.log_activity_and_notify(
    task_rec.couple_id,
    new.user_id,
    'task_reaction',
    'sent a heart reaction to "' || task_rec.title || '"',
    task_rec.id,
    'task_reaction',
    actor_name || ' appreciated your completed task "' || task_rec.title || '" ❤️',
    task_rec.user_id
  );

  return new;
end;
$$;

drop trigger if exists trg_task_reaction_activity on public.task_reactions;
create trigger trg_task_reaction_activity
  after insert on public.task_reactions
  for each row execute function public.trg_fn_task_reaction_activity();

create or replace function public.trg_fn_calendar_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  select full_name into actor_name from public.profiles where id = new.user_id;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');

  perform public.log_activity_and_notify(
    new.couple_id,
    new.user_id,
    'event_created',
    'added agenda "' || new.title || '"',
    new.id,
    'event_created',
    actor_name || ' added "' || new.title || '" to the shared calendar'
  );

  return new;
end;
$$;

drop trigger if exists trg_calendar_activity on public.calendar_events;
create trigger trg_calendar_activity
  after insert on public.calendar_events
  for each row execute function public.trg_fn_calendar_activity();

create or replace function public.trg_fn_mood_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  select full_name into actor_name from public.profiles where id = new.user_id;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');

  perform public.log_activity_and_notify(
    new.couple_id,
    new.user_id,
    'mood_updated',
    'shared today''s mood: ' || new.mood,
    new.id,
    'mood_updated',
    actor_name || ' is feeling ' || lower(new.mood) || ' today'
  );

  return new;
end;
$$;

drop trigger if exists trg_mood_activity on public.daily_moods;
create trigger trg_mood_activity
  after insert or update of mood, note on public.daily_moods
  for each row execute function public.trg_fn_mood_activity();

create or replace function public.trg_fn_shared_note_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_id_to_log uuid := coalesce(auth.uid(), new.user_id);
  actor_name text;
  action_label text;
begin
  select full_name into actor_name from public.profiles where id = actor_id_to_log;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');
  action_label := case when tg_op = 'INSERT' then 'created' else 'updated' end;

  if tg_op = 'INSERT' or (old.title is distinct from new.title or old.content is distinct from new.content) then
    perform public.log_activity_and_notify(
      new.couple_id,
      actor_id_to_log,
      'shared_note_updated',
      action_label || ' shared note "' || new.title || '"',
      new.id,
      case when tg_op = 'INSERT' then 'shared_note_created' else null end,
      case when tg_op = 'INSERT' then actor_name || ' created shared note "' || new.title || '"' else null end
    );
  end if;

  return new;
end;
$$;

drop trigger if exists trg_shared_note_activity on public.shared_notes;
create trigger trg_shared_note_activity
  after insert or update on public.shared_notes
  for each row execute function public.trg_fn_shared_note_activity();

create or replace function public.trg_fn_memory_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  actor_name text;
begin
  select full_name into actor_name from public.profiles where id = new.user_id;
  actor_name := coalesce(nullif(actor_name, ''), 'Partner');

  perform public.log_activity_and_notify(
    new.couple_id,
    new.user_id,
    'memory_created',
    'uploaded a memory "' || new.title || '"',
    new.id,
    'memory_created',
    actor_name || ' added a new memory: "' || new.title || '"'
  );

  return new;
end;
$$;

drop trigger if exists trg_memory_activity on public.memories;
create trigger trg_memory_activity
  after insert on public.memories
  for each row execute function public.trg_fn_memory_activity();

create or replace function public.trg_fn_status_activity()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if tg_op = 'UPDATE' and old.status is distinct from new.status then
    perform public.log_activity_and_notify(
      new.couple_id,
      new.user_id,
      'status_updated',
      'updated status to ' || new.status,
      new.id,
      null,
      null
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_status_activity on public.activity_status;
create trigger trg_status_activity
  after update on public.activity_status
  for each row execute function public.trg_fn_status_activity();

-- ============================================================================
-- 11. Row Level Security (RLS)
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.couples enable row level security;
alter table public.couple_members enable row level security;
alter table public.couple_invitations enable row level security;
alter table public.activity_status enable row level security;
alter table public.tasks enable row level security;
alter table public.task_reactions enable row level security;
alter table public.calendar_events enable row level security;
alter table public.daily_moods enable row level security;
alter table public.personal_notes enable row level security;
alter table public.shared_notes enable row level security;
alter table public.memories enable row level security;
alter table public.activity_logs enable row level security;
alter table public.notifications enable row level security;

-- PROFILES
drop policy if exists "profiles_select_self_or_partner" on public.profiles;
create policy "profiles_select_self_or_partner" on public.profiles
  for select to authenticated
  using (
    id = auth.uid()
    or exists (
      select 1
      from public.couple_members cm
      where cm.user_id = profiles.id
        and cm.couple_id = public.get_my_couple_id()
    )
  );

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- COUPLES
drop policy if exists "couples_select_member" on public.couples;
create policy "couples_select_member" on public.couples
  for select to authenticated
  using (public.is_couple_member(id));

drop policy if exists "couples_update_member" on public.couples;
create policy "couples_update_member" on public.couples
  for update to authenticated
  using (public.is_couple_member(id))
  with check (public.is_couple_member(id));

-- COUPLE MEMBERS (uses non-recursive helper)
drop policy if exists "couple_members_select_same_couple" on public.couple_members;
create policy "couple_members_select_same_couple" on public.couple_members
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

-- COUPLE INVITATIONS
drop policy if exists "couple_invitations_select_same_couple" on public.couple_invitations;
create policy "couple_invitations_select_same_couple" on public.couple_invitations
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "couple_invitations_delete_own" on public.couple_invitations;
create policy "couple_invitations_delete_own" on public.couple_invitations
  for delete to authenticated
  using (invited_by = auth.uid() and used_at is null);

-- ACTIVITY STATUS
drop policy if exists "activity_status_select_couple" on public.activity_status;
create policy "activity_status_select_couple" on public.activity_status
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "activity_status_insert_own" on public.activity_status;
create policy "activity_status_insert_own" on public.activity_status
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "activity_status_update_own" on public.activity_status;
create policy "activity_status_update_own" on public.activity_status
  for update to authenticated
  using (user_id = auth.uid() and couple_id = public.get_my_couple_id())
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

-- TASKS (view both in couple, only owner can modify/delete)
drop policy if exists "tasks_select_couple" on public.tasks;
create policy "tasks_select_couple" on public.tasks
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "tasks_insert_own" on public.tasks;
create policy "tasks_insert_own" on public.tasks
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "tasks_update_own" on public.tasks;
create policy "tasks_update_own" on public.tasks
  for update to authenticated
  using (user_id = auth.uid() and couple_id = public.get_my_couple_id())
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "tasks_delete_own" on public.tasks;
create policy "tasks_delete_own" on public.tasks
  for delete to authenticated
  using (user_id = auth.uid() and couple_id = public.get_my_couple_id());

-- TASK REACTIONS
drop policy if exists "task_reactions_select_couple" on public.task_reactions;
create policy "task_reactions_select_couple" on public.task_reactions
  for select to authenticated
  using (
    exists (
      select 1 from public.tasks t
      where t.id = task_reactions.task_id
        and t.couple_id = public.get_my_couple_id()
    )
  );

drop policy if exists "task_reactions_insert_couple_member" on public.task_reactions;
create policy "task_reactions_insert_couple_member" on public.task_reactions
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.tasks t
      where t.id = task_reactions.task_id
        and t.couple_id = public.get_my_couple_id()
    )
  );

drop policy if exists "task_reactions_delete_own" on public.task_reactions;
create policy "task_reactions_delete_own" on public.task_reactions
  for delete to authenticated
  using (
    user_id = auth.uid()
    and exists (
      select 1 from public.tasks t
      where t.id = task_reactions.task_id
        and t.couple_id = public.get_my_couple_id()
    )
  );

-- CALENDAR EVENTS
drop policy if exists "calendar_events_select_couple" on public.calendar_events;
create policy "calendar_events_select_couple" on public.calendar_events
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "calendar_events_insert_member" on public.calendar_events;
create policy "calendar_events_insert_member" on public.calendar_events
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "calendar_events_update_owner_or_shared" on public.calendar_events;
create policy "calendar_events_update_owner_or_shared" on public.calendar_events
  for update to authenticated
  using (couple_id = public.get_my_couple_id() and (user_id = auth.uid() or is_shared = true))
  with check (couple_id = public.get_my_couple_id() and (user_id = auth.uid() or is_shared = true));

drop policy if exists "calendar_events_delete_owner_or_shared" on public.calendar_events;
create policy "calendar_events_delete_owner_or_shared" on public.calendar_events
  for delete to authenticated
  using (couple_id = public.get_my_couple_id() and (user_id = auth.uid() or is_shared = true));

-- DAILY MOODS (view both in couple, edit own only)
drop policy if exists "daily_moods_select_couple" on public.daily_moods;
create policy "daily_moods_select_couple" on public.daily_moods
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "daily_moods_insert_own" on public.daily_moods;
create policy "daily_moods_insert_own" on public.daily_moods
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "daily_moods_update_own" on public.daily_moods;
create policy "daily_moods_update_own" on public.daily_moods
  for update to authenticated
  using (user_id = auth.uid() and couple_id = public.get_my_couple_id())
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "daily_moods_delete_own" on public.daily_moods;
create policy "daily_moods_delete_own" on public.daily_moods
  for delete to authenticated
  using (user_id = auth.uid() and couple_id = public.get_my_couple_id());

-- PERSONAL NOTES (strictly private to owner!)
drop policy if exists "personal_notes_select_own" on public.personal_notes;
create policy "personal_notes_select_own" on public.personal_notes
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "personal_notes_insert_own" on public.personal_notes;
create policy "personal_notes_insert_own" on public.personal_notes
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists "personal_notes_update_own" on public.personal_notes;
create policy "personal_notes_update_own" on public.personal_notes
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists "personal_notes_delete_own" on public.personal_notes;
create policy "personal_notes_delete_own" on public.personal_notes
  for delete to authenticated
  using (user_id = auth.uid());

-- SHARED NOTES (both couple members can read & edit)
drop policy if exists "shared_notes_select_couple" on public.shared_notes;
create policy "shared_notes_select_couple" on public.shared_notes
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "shared_notes_insert_couple" on public.shared_notes;
create policy "shared_notes_insert_couple" on public.shared_notes
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "shared_notes_update_couple" on public.shared_notes;
create policy "shared_notes_update_couple" on public.shared_notes
  for update to authenticated
  using (couple_id = public.get_my_couple_id())
  with check (couple_id = public.get_my_couple_id());

drop policy if exists "shared_notes_delete_couple" on public.shared_notes;
create policy "shared_notes_delete_couple" on public.shared_notes
  for delete to authenticated
  using (couple_id = public.get_my_couple_id());

-- MEMORIES
drop policy if exists "memories_select_couple" on public.memories;
create policy "memories_select_couple" on public.memories
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

drop policy if exists "memories_insert_couple" on public.memories;
create policy "memories_insert_couple" on public.memories
  for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "memories_update_owner" on public.memories;
create policy "memories_update_owner" on public.memories
  for update to authenticated
  using (couple_id = public.get_my_couple_id() and user_id = auth.uid())
  with check (couple_id = public.get_my_couple_id() and user_id = auth.uid());

drop policy if exists "memories_delete_owner" on public.memories;
create policy "memories_delete_owner" on public.memories
  for delete to authenticated
  using (couple_id = public.get_my_couple_id() and user_id = auth.uid());

-- ACTIVITY LOGS (read-only for couple members, written by triggers)
drop policy if exists "activity_logs_select_couple" on public.activity_logs;
create policy "activity_logs_select_couple" on public.activity_logs
  for select to authenticated
  using (couple_id = public.get_my_couple_id());

-- NOTIFICATIONS (read and mark-read for recipient only)
drop policy if exists "notifications_select_recipient" on public.notifications;
create policy "notifications_select_recipient" on public.notifications
  for select to authenticated
  using (recipient_id = auth.uid() and couple_id = public.get_my_couple_id());

drop policy if exists "notifications_update_recipient" on public.notifications;
create policy "notifications_update_recipient" on public.notifications
  for update to authenticated
  using (recipient_id = auth.uid())
  with check (recipient_id = auth.uid());

-- ============================================================================
-- 12. Storage Buckets & Policies
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'memories',
  'memories',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'avatars',
  'avatars',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 2097152,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

-- Memories private bucket policies: path format <couple_id>/<user_id>/<filename>
drop policy if exists "memories_bucket_select" on storage.objects;
create policy "memories_bucket_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'memories'
    and (storage.foldername(name))[1] = public.get_my_couple_id()::text
  );

drop policy if exists "memories_bucket_insert" on storage.objects;
create policy "memories_bucket_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'memories'
    and (storage.foldername(name))[1] = public.get_my_couple_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

drop policy if exists "memories_bucket_delete" on storage.objects;
create policy "memories_bucket_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'memories'
    and (storage.foldername(name))[1] = public.get_my_couple_id()::text
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- Avatars bucket policies: path format <user_id>/<filename>
drop policy if exists "avatars_bucket_select" on storage.objects;
create policy "avatars_bucket_select" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');

drop policy if exists "avatars_bucket_insert" on storage.objects;
create policy "avatars_bucket_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_bucket_update" on storage.objects;
create policy "avatars_bucket_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "avatars_bucket_delete" on storage.objects;
create policy "avatars_bucket_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'avatars'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- ============================================================================
-- 13. Realtime Publication Setup
-- ============================================================================

do $$
declare
  tbl text;
  tables text[] := array[
    'profiles',
    'couple_members',
    'activity_status',
    'tasks',
    'task_reactions',
    'calendar_events',
    'daily_moods',
    'shared_notes',
    'memories',
    'activity_logs',
    'notifications'
  ];
begin
  foreach tbl in array tables loop
    execute format('alter table public.%I replica identity full', tbl);
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;
