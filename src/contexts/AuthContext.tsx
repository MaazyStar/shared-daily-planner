import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from '@/lib/supabase';
import type {
  ActivityStatusRecord,
  Couple,
  CoupleMember,
  Profile,
} from '@/types/database';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  profile: Profile | null;
  couple: Couple | null;
  members: CoupleMember[];
  partner: Profile | null;
  activityStatuses: ActivityStatusRecord[];
  onlineUserIds: string[];
  loading: boolean;
  workspaceLoading: boolean;
  refreshWorkspace: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [couple, setCouple] = useState<Couple | null>(null);
  const [members, setMembers] = useState<CoupleMember[]>([]);
  const [activityStatuses, setActivityStatuses] = useState<ActivityStatusRecord[]>([]);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);

  const user = session?.user ?? null;

  const loadProfile = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle();

    if (!error && data) {
      setProfile(data as Profile);
    }
  }, []);

  const loadWorkspace = useCallback(async (userId: string) => {
    setWorkspaceLoading(true);
    try {
      const { data: myMembership, error: memberErr } = await supabase
        .from('couple_members')
        .select('couple_id')
        .eq('user_id', userId)
        .maybeSingle();

      if (memberErr || !myMembership) {
        setCouple(null);
        setMembers([]);
        setActivityStatuses([]);
        return;
      }

      const coupleId = myMembership.couple_id as string;

      const [coupleRes, membersRes, statusesRes] = await Promise.all([
        supabase.from('couples').select('*').eq('id', coupleId).single(),
        supabase
          .from('couple_members')
          .select('*, profile:profiles(*)')
          .eq('couple_id', coupleId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('activity_status')
          .select('*')
          .eq('couple_id', coupleId),
      ]);

      if (coupleRes.data) setCouple(coupleRes.data as Couple);
      if (membersRes.data) {
        const formatted = (membersRes.data as Array<CoupleMember & { profile: Profile | Profile[] }>).map(
          (m) => ({
            ...m,
            profile: Array.isArray(m.profile) ? m.profile[0] : m.profile,
          })
        );
        setMembers(formatted);
      }
      if (statusesRes.data) setActivityStatuses(statusesRes.data as ActivityStatusRecord[]);
    } finally {
      setWorkspaceLoading(false);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) await loadProfile(user.id);
  }, [user?.id, loadProfile]);

  const refreshWorkspace = useCallback(async () => {
    if (user?.id) {
      await Promise.all([loadProfile(user.id), loadWorkspace(user.id)]);
    }
  }, [user?.id, loadProfile, loadWorkspace]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    let mounted = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!mounted) return;
      setSession(data.session);
      if (data.session?.user) {
        await Promise.all([
          loadProfile(data.session.user.id),
          loadWorkspace(data.session.user.id),
        ]);
      }
      if (mounted) setLoading(false);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange(
      async (_event, nextSession) => {
        if (!mounted) return;
        setSession(nextSession);
        if (nextSession?.user) {
          await Promise.all([
            loadProfile(nextSession.user.id),
            loadWorkspace(nextSession.user.id),
          ]);
        } else {
          setProfile(null);
          setCouple(null);
          setMembers([]);
          setActivityStatuses([]);
          setOnlineUserIds([]);
        }
        setLoading(false);
      }
    );

    return () => {
      mounted = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadProfile, loadWorkspace]);

  // Realtime subscription for couple members, profiles, activity status, and Presence
  useEffect(() => {
    if (!isSupabaseConfigured || !couple?.id || !user?.id) return;

    const channel = supabase
      .channel(`workspace:${couple.id}`, {
        config: {
          presence: { key: user.id },
        },
      })
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        setOnlineUserIds(Object.keys(state));
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'activity_status',
          filter: `couple_id=eq.${couple.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT' || payload.eventType === 'UPDATE') {
            const next = payload.new as ActivityStatusRecord;
            setActivityStatuses((prev) => {
              const exists = prev.some((s) => s.id === next.id);
              return exists ? prev.map((s) => (s.id === next.id ? next : s)) : [...prev, next];
            });
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'couple_members',
          filter: `couple_id=eq.${couple.id}`,
        },
        () => {
          void loadWorkspace(user.id);
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'profiles',
        },
        (payload) => {
          const updated = payload.new as Profile;
          if (updated.id === user.id) {
            setProfile(updated);
          }
          setMembers((prev) =>
            prev.map((m) => (m.user_id === updated.id ? { ...m, profile: updated } : m))
          );
        }
      )
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          await channel.track({
            user_id: user.id,
            online_at: new Date().toISOString(),
          });
        }
      });

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [couple?.id, user?.id, loadWorkspace]);

  const partner = useMemo(() => {
    if (!user?.id) return null;
    const other = members.find((m) => m.user_id !== user.id);
    return other?.profile ?? null;
  }, [members, user?.id]);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        session,
        user,
        profile,
        couple,
        members,
        partner,
        activityStatuses,
        onlineUserIds,
        loading,
        workspaceLoading,
        refreshWorkspace,
        refreshProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
