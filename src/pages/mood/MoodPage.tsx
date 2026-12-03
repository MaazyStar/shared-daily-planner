import React, { useCallback, useEffect, useState } from 'react';
import { Smile } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { supabase } from '@/lib/supabase';
import { fetchMoods, upsertTodayMood } from '@/services/moodService';
import { MOOD_OPTIONS } from '@/utils/constants';
import { formatJakartaShortDate, getJakartaDateString } from '@/utils/date';
import { Avatar } from '@/components/common/Avatar';
import { EmptyState } from '@/components/common/EmptyState';
import type { DailyMood, MoodType } from '@/types/database';

export const MoodPage: React.FC = () => {
  const { user, profile, partner, couple, members } = useAuth();
  const { showToast } = useToast();

  const todayKey = getJakartaDateString();
  const [moods, setMoods] = useState<DailyMood[]>([]);
  const [selectedMood, setSelectedMood] = useState<MoodType>('Happy');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadMoods = useCallback(async () => {
    if (!couple?.id) return;
    try {
      const data = await fetchMoods(couple.id, 60);
      setMoods(data);
      const mineToday = data.find((m) => m.user_id === user?.id && m.mood_date === todayKey);
      if (mineToday) {
        setSelectedMood(mineToday.mood);
        setNote(mineToday.note ?? '');
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load moods.', {
        variant: 'error',
      });
    } finally {
      setLoading(false);
    }
  }, [couple?.id, user?.id, todayKey, showToast]);

  useEffect(() => {
    void loadMoods();
  }, [loadMoods]);

  useEffect(() => {
    if (!couple?.id) return;
    const channel = supabase
      .channel(`moods:${couple.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'daily_moods',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const incoming = payload.new as DailyMood;
            setMoods((prev) => {
              const exists = prev.some((m) => m.id === incoming.id);
              return exists
                ? prev.map((m) => (m.id === incoming.id ? incoming : m))
                : [incoming, ...prev];
            });
          }
        }
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id]);

  const handleSaveMood = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple?.id || !user?.id) return;
    setSaving(true);
    try {
      const saved = await upsertTodayMood({
        couple_id: couple.id,
        user_id: user.id,
        mood: selectedMood,
        note,
        mood_date: todayKey,
      });
      setMoods((prev) => {
        const exists = prev.some((m) => m.id === saved.id);
        return exists ? prev.map((m) => (m.id === saved.id ? saved : m)) : [saved, ...prev];
      });
      showToast('Mood saved for today!', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save mood.', {
        variant: 'error',
      });
    } finally {
      setSaving(false);
    }
  };

  const myTodayMood = moods.find((m) => m.user_id === user?.id && m.mood_date === todayKey);
  const partnerTodayMood = partner
    ? moods.find((m) => m.user_id === partner.id && m.mood_date === todayKey)
    : undefined;

  const getMember = (uid: string) => members.find((m) => m.user_id === uid)?.profile;

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-serif text-3xl text-ink">Daily Mood</h1>
        <p className="text-sm text-ink-muted">
          Check in with how you’re feeling today so you and your partner stay emotionally close.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Check-in Form */}
        <form onSubmit={handleSaveMood} className="surface-card p-5 sm:p-6 lg:col-span-7 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-ink">
                {myTodayMood ? 'Update Today’s Mood' : 'How are you feeling today?'}
              </h2>
              <p className="text-xs text-ink-muted">
                {formatJakartaShortDate(`${todayKey}T12:00:00+07:00`)}
              </p>
            </div>
            {myTodayMood && (
              <span className="rounded-full bg-sage-light/60 px-2.5 py-1 text-[11px] font-medium text-sage-dark">
                Checked in today
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {MOOD_OPTIONS.map((opt) => {
              const active = selectedMood === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedMood(opt.value)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-2xl border p-3 text-center transition-all ${
                    active
                      ? 'border-terracotta bg-blush-soft/70 shadow-xs'
                      : 'border-border bg-white hover:bg-canvas'
                  }`}
                >
                  <span className="text-2xl">{opt.emoji}</span>
                  <span className="text-xs font-medium text-ink">{opt.label}</span>
                </button>
              );
            })}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-ink">
              Short note (optional)
            </label>
            <textarea
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Share a little context with your partner..."
              className="input-field resize-none"
            />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="btn-primary">
              {saving ? 'Saving...' : myTodayMood ? 'Update Today’s Mood' : 'Share Today’s Mood'}
            </button>
          </div>
        </form>

        {/* Partner Today Card */}
        <div className="surface-card p-5 sm:p-6 lg:col-span-5 flex flex-col justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink">Today’s Check-ins</h2>
            <p className="text-xs text-ink-muted">Synced in real time</p>

            <div className="mt-4 space-y-3">
              {[
                { label: profile?.full_name || 'You', avatar: profile?.avatar_url, record: myTodayMood },
                {
                  label: partner?.full_name || 'Partner',
                  avatar: partner?.avatar_url,
                  record: partnerTodayMood,
                },
              ].map((entry) => {
                const meta = MOOD_OPTIONS.find((m) => m.value === entry.record?.mood);
                return (
                  <div
                    key={entry.label}
                    className="rounded-2xl border border-border bg-canvas/70 p-4"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={entry.label} url={entry.avatar} size="sm" />
                        <span className="text-sm font-semibold text-ink">{entry.label}</span>
                      </div>
                      {meta ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.pillClass}`}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                      ) : (
                        <span className="text-xs text-ink-subtle">No check-in yet</span>
                      )}
                    </div>
                    {entry.record?.note && (
                      <p className="mt-2.5 text-xs leading-relaxed text-ink-muted">
                        “{entry.record.note}”
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Mood History */}
      <div className="surface-card p-5 sm:p-6">
        <h2 className="mb-4 text-base font-semibold text-ink">Mood History</h2>
        {loading ? (
          <div className="h-28 animate-pulse rounded-2xl bg-muted" />
        ) : moods.length === 0 ? (
          <EmptyState
            icon={Smile}
            title="No mood history yet"
            description="Your daily check-ins will create a gentle emotional timeline here."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {moods.map((entry) => {
              const member = getMember(entry.user_id);
              const meta = MOOD_OPTIONS.find((m) => m.value === entry.mood);
              return (
                <div
                  key={entry.id}
                  className="rounded-2xl border border-border bg-canvas/60 p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Avatar name={member?.full_name} url={member?.avatar_url} size="xs" />
                      <span className="text-xs font-semibold text-ink">
                        {member?.full_name.split(' ')[0] || 'Member'}
                      </span>
                    </div>
                    <span className="text-[11px] text-ink-subtle">
                      {formatJakartaShortDate(`${entry.mood_date}T12:00:00+07:00`)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{meta?.emoji}</span>
                    <span className="text-sm font-medium text-ink">{entry.mood}</span>
                  </div>
                  {entry.note && (
                    <p className="text-xs leading-relaxed text-ink-muted">{entry.note}</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
