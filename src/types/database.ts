export type ActivityStatusType =
  | 'Working'
  | 'Studying'
  | 'Resting'
  | 'Eating'
  | 'Sleeping'
  | 'Available';

export type TaskPriority = 'Low' | 'Medium' | 'High';

export type CalendarCategory =
  | 'Personal'
  | 'Work'
  | 'Study'
  | 'Date'
  | 'Important'
  | 'Other';

export type MoodType =
  | 'Happy'
  | 'Loved'
  | 'Excited'
  | 'Calm'
  | 'Tired'
  | 'Sad'
  | 'Stressed'
  | 'Anxious';

export interface Profile {
  id: string;
  full_name: string;
  username: string;
  avatar_url: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
}

export interface Couple {
  id: string;
  name: string;
  created_at: string;
}

export interface CoupleMember {
  id: string;
  couple_id: string;
  user_id: string;
  joined_at: string;
  profile?: Profile;
}

export interface CoupleInvitation {
  id: string;
  couple_id: string;
  invited_by: string;
  expires_at: string;
  used_at: string | null;
  created_at: string;
}

export interface ActivityStatusRecord {
  id: string;
  couple_id: string;
  user_id: string;
  status: ActivityStatusType;
  updated_at: string;
}

export interface TaskReaction {
  id: string;
  task_id: string;
  user_id: string;
  reaction_type: 'heart';
  created_at: string;
}

export interface TaskItem {
  id: string;
  couple_id: string;
  user_id: string;
  title: string;
  description: string | null;
  deadline: string | null;
  priority: TaskPriority;
  is_completed: boolean;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  reactions?: TaskReaction[];
}

export interface CalendarEvent {
  id: string;
  couple_id: string;
  user_id: string;
  title: string;
  description: string | null;
  category: CalendarCategory;
  start_at: string;
  end_at: string;
  is_shared: boolean;
  created_at: string;
  updated_at: string;
}

export interface DailyMood {
  id: string;
  couple_id: string;
  user_id: string;
  mood: MoodType;
  note: string | null;
  mood_date: string;
  created_at: string;
  updated_at: string;
}

export interface PersonalNote {
  id: string;
  user_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface SharedNote {
  id: string;
  couple_id: string;
  user_id: string;
  title: string;
  content: string;
  created_at: string;
  updated_at: string;
}

export interface MemoryItem {
  id: string;
  couple_id: string;
  user_id: string;
  title: string;
  description: string | null;
  image_path: string;
  memory_date: string;
  location: string | null;
  created_at: string;
  updated_at: string;
  signed_url?: string;
}

export interface ActivityLog {
  id: string;
  couple_id: string;
  user_id: string;
  activity_type: string;
  description: string;
  related_item_id: string | null;
  created_at: string;
}

export interface NotificationItem {
  id: string;
  couple_id: string;
  recipient_id: string;
  actor_id: string;
  type: string;
  message: string;
  is_read: boolean;
  created_at: string;
}
