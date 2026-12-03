import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { HeartHandshake, Link2, LogOut, Sparkles, UserPlus } from 'lucide-react';
import { BrandLogo } from '@/components/common/BrandLogo';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import { acceptCoupleInvitation, createCoupleWorkspace } from '@/services/workspaceService';

export const OnboardingWorkspacePage: React.FC = () => {
  const { profile, refreshWorkspace, signOut } = useAuth();
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();

  const initialCode =
    searchParams.get('code') ||
    searchParams.get('invite') ||
    localStorage.getItem('pending_invite_code') ||
    '';
  const [mode, setMode] = useState<'create' | 'join'>(initialCode ? 'join' : 'create');
  const [workspaceName, setWorkspaceName] = useState('Our Little Space');
  const [inviteCode, setInviteCode] = useState(initialCode);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    const code = searchParams.get('code') || searchParams.get('invite');
    if (code) {
      setInviteCode(code);
      setMode('join');
    }
  }, [searchParams]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await createCoupleWorkspace(workspaceName);
      await refreshWorkspace();
      showToast('Your shared workspace is ready!', { variant: 'success' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to create workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!inviteCode.trim()) {
      setErrorMsg('Please enter an invitation code.');
      return;
    }
    setSubmitting(true);
    try {
      await acceptCoupleInvitation(inviteCode.trim());
      localStorage.removeItem('pending_invite_code');
      await refreshWorkspace();
      showToast('Connected with your partner!', { variant: 'success' });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not join workspace.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas px-4 py-8">
      <div className="mx-auto flex max-w-xl items-center justify-between mb-8">
        <BrandLogo />
        <button type="button" onClick={signOut} className="btn-ghost text-xs">
          <LogOut className="h-4 w-4" />
          Sign out
        </button>
      </div>

      <div className="mx-auto max-w-xl rounded-3xl border border-border bg-white p-6 shadow-card sm:p-8">
        <div className="mb-6">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush-soft px-3 py-1 text-xs font-medium text-terracotta-dark">
            <HeartHandshake className="h-3.5 w-3.5" />
            Couple Workspace Setup
          </span>
          <h1 className="mt-3 font-serif text-3xl text-ink">
            Hello, {profile?.full_name || 'there'}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            Shared Daily Planner connects two accounts in one private sanctuary. Create a new space or join your partner’s invitation.
          </p>
        </div>

        <div className="mb-6 grid grid-cols-2 gap-2 rounded-2xl bg-muted p-1.5">
          <button
            type="button"
            onClick={() => {
              setMode('create');
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === 'create'
                ? 'bg-white text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <Sparkles className="h-4 w-4 text-terracotta" />
            Create New Space
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('join');
              setErrorMsg(null);
            }}
            className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition-all ${
              mode === 'join'
                ? 'bg-white text-ink shadow-sm'
                : 'text-ink-muted hover:text-ink'
            }`}
          >
            <UserPlus className="h-4 w-4 text-sage-dark" />
            Join with Code
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 rounded-xl border border-blush bg-blush-soft px-3.5 py-2.5 text-xs font-medium text-terracotta-dark">
            {errorMsg}
          </div>
        )}

        {mode === 'create' ? (
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Workspace Name
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="e.g. Ferdian & Partner"
                className="input-field"
                required
              />
              <p className="mt-1.5 text-xs text-ink-subtle">
                Once created, you can generate an invite code or link in Settings or on the Dashboard.
              </p>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Creating space...' : 'Create Couple Workspace'}
            </button>
          </form>
        ) : (
          <form onSubmit={handleJoin} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">
                Partner Invitation Code
              </label>
              <div className="relative">
                <Link2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="text"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A1B2C3D4"
                  className="input-field pl-10 uppercase tracking-widest"
                  required
                />
              </div>
              <p className="mt-1.5 text-xs text-ink-subtle">
                Ask your partner to generate an invitation code from their workspace. Codes are single-use and expire automatically.
              </p>
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full py-3">
              {submitting ? 'Joining workspace...' : 'Join Couple Workspace'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
