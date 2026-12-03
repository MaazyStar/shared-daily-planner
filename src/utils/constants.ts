import type { ActivityStatusType, CalendarCategory, MoodType, TaskPriority } from '@/types/database';

export const ACTIVITY_STATUS_OPTIONS: {
  value: ActivityStatusType;
  label: string;
  emoji: string;
  dotClass: string;
}[] = [
  { value: 'Available', label: 'Available', emoji: '✨', dotClass: 'bg-sage' },
  { value: 'Working', label: 'Working', emoji: '💻', dotClass: 'bg-terracotta' },
  { value: 'Studying', label: 'Studying', emoji: '📖', dotClass: 'bg-amber-500' },
  { value: 'Resting', label: 'Resting', emoji: '☕', dotClass: 'bg-stone-400' },
  { value: 'Eating', label: 'Eating', emoji: '🍽️', dotClass: 'bg-orange-400' },
  { value: 'Sleeping', label: 'Sleeping', emoji: '🌙', dotClass: 'bg-indigo-300' },
];

export const MOOD_OPTIONS: {
  value: MoodType;
  emoji: string;
  label: string;
  pillClass: string;
}[] = [
  { value: 'Happy', emoji: '😊', label: 'Happy', pillClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'Loved', emoji: '🥰', label: 'Loved', pillClass: 'bg-blush-soft text-terracotta-dark border-blush' },
  { value: 'Excited', emoji: '🤩', label: 'Excited', pillClass: 'bg-orange-50 text-orange-800 border-orange-200' },
  { value: 'Calm', emoji: '😌', label: 'Calm', pillClass: 'bg-sage-light/50 text-sage-dark border-sage/40' },
  { value: 'Tired', emoji: '😴', label: 'Tired', pillClass: 'bg-stone-100 text-stone-700 border-stone-200' },
  { value: 'Sad', emoji: '😔', label: 'Sad', pillClass: 'bg-slate-100 text-slate-700 border-slate-200' },
  { value: 'Stressed', emoji: '😤', label: 'Stressed', pillClass: 'bg-rose-50 text-rose-800 border-rose-200' },
  { value: 'Anxious', emoji: '😟', label: 'Anxious', pillClass: 'bg-yellow-50 text-yellow-800 border-yellow-200' },
];

export const TASK_PRIORITY_STYLES: Record<TaskPriority, { badge: string; label: string }> = {
  Low: {
    badge: 'bg-sage-light/60 text-sage-dark border-sage/30',
    label: 'Low',
  },
  Medium: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200/80',
    label: 'Medium',
  },
  High: {
    badge: 'bg-blush-soft text-terracotta-dark border-blush',
    label: 'High',
  },
};

export const CALENDAR_CATEGORIES: {
  value: CalendarCategory;
  label: string;
  badgeClass: string;
}[] = [
  { value: 'Date', label: 'Date', badgeClass: 'bg-blush-soft text-terracotta-dark border-blush' },
  { value: 'Personal', label: 'Personal', badgeClass: 'bg-muted text-ink border-border' },
  { value: 'Work', label: 'Work', badgeClass: 'bg-stone-100 text-stone-700 border-stone-200' },
  { value: 'Study', label: 'Study', badgeClass: 'bg-sage-light/60 text-sage-dark border-sage/40' },
  { value: 'Important', label: 'Important', badgeClass: 'bg-amber-50 text-amber-800 border-amber-200' },
  { value: 'Other', label: 'Other', badgeClass: 'bg-white text-ink-muted border-border' },
];
