import React, { useState } from 'react';
import { Camera, Check, Copy, HeartHandshake, Link2, Sparkles, User } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';
import {
  createCoupleInvitation,
  updateCoupleName,
  updateProfileDetails,
  uploadAvatarFile,
} from '@/services/workspaceService';
import { Avatar } from '@/components/common/Avatar';
import { formatJakartaDateTime } from '@/utils/date';

export const SettingsPage: React.FC = () => {
  const { user, profile, couple, partner, refreshProfile, refreshWorkspace } = useAuth();
  const { showToast } = useToast();

  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [username, setUsername] = useState(profile?.username ?? '');
  const [workspaceName, setWorkspaceName] = useState(couple?.name ?? '');

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [savingWorkspace, setSavingWorkspace] = useState(false);

  const [inviteData, setInviteData] = useState<{ code: string; expires_at: string } | null>(null);
  const [generatingInvite, setGeneratingInvite] = useState(false);
  const [copiedType, setCopiedType] = useState<'code' | 'link' | null>(null);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.id) return;
    setSavingProfile(true);
    try {
      await updateProfileDetails(user.id, {
        full_name: fullName.trim(),
        username: username.trim().toLowerCase().replace(/[^a-z0-9_]/g, ''),
      });
      await refreshProfile();
      showToast('Profile updated!', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update profile.', {
        variant: 'error',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user?.id) return;
    setUploadingAvatar(true);
    try {
      const publicUrl = await uploadAvatarFile(user.id, file);
      await updateProfileDetails(user.id, { avatar_url: publicUrl });
      await refreshProfile();
      showToast('Profile photo updated!', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to upload avatar.', {
        variant: 'error',
      });
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveWorkspaceName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couple?.id || !workspaceName.trim()) return;
    setSavingWorkspace(true);
    try {
      await updateCoupleName(couple.id, workspaceName);
      await refreshWorkspace();
      showToast('Workspace name updated!', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update workspace name.', {
        variant: 'error',
      });
    } finally {
      setSavingWorkspace(false);
    }
  };

  const handleGenerateInvite = async () => {
    setGeneratingInvite(true);
    try {
      const res = await createCoupleInvitation(48);
      setInviteData({ code: res.code, expires_at: res.expires_at });
      showToast('New invitation generated!', { variant: 'success' });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to generate invitation.', {
        variant: 'error',
      });
    } finally {
      setGeneratingInvite(false);
    }
  };

  const copyText = async (value: string, type: 'code' | 'link') => {
    await navigator.clipboard.writeText(value);
    setCopiedType(type);
    window.setTimeout(() => setCopiedType(null), 2000);
    showToast(type === 'code' ? 'Invite code copied!' : 'Invite link copied!', {
      variant: 'success',
    });
  };

  const inviteUrl = inviteData
    ? `${window.location.origin}/?invite=${encodeURIComponent(inviteData.code)}`
    : '';

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <h1 className="font-serif text-3xl text-ink">Profile & Workspace</h1>
        <p className="text-sm text-ink-muted">
          Manage your personal details and your shared couple space.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Profile Card */}
        <section className="surface-card p-6 space-y-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
            <User className="h-4 w-4 text-terracotta" />
            Your Profile
          </div>

          <div className="flex items-center gap-4">
            <Avatar name={profile?.full_name} url={profile?.avatar_url} size="xl" />
            <div>
              <label className="btn-secondary cursor-pointer text-xs">
                <Camera className="h-3.5 w-3.5" />
                {uploadingAvatar ? 'Uploading...' : 'Change Photo'}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="hidden"
                  disabled={uploadingAvatar}
                />
              </label>
              <p className="mt-1.5 text-[11px] text-ink-subtle">JPG, PNG, or WebP up to 2 MB</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Full Name</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="input-field"
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-ink">Email</label>
              <input
                type="email"
                value={profile?.email || user?.email || ''}
                disabled
                className="input-field bg-canvas text-ink-muted cursor-not-allowed"
              />
            </div>

            <button type="submit" disabled={savingProfile} className="btn-primary">
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </form>
        </section>

        {/* Couple Workspace & Invitation */}
        <section className="surface-card p-6 space-y-5">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-ink-subtle">
            <HeartHandshake className="h-4 w-4 text-sage-dark" />
            Couple Workspace
          </div>

          <form onSubmit={handleSaveWorkspaceName} className="flex gap-2">
            <input
              type="text"
              value={workspaceName}
              onChange={(e) => setWorkspaceName(e.target.value)}
              placeholder="Workspace Name"
              className="input-field flex-1"
              required
            />
            <button type="submit" disabled={savingWorkspace} className="btn-secondary shrink-0">
              {savingWorkspace ? 'Saving...' : 'Rename'}
            </button>
          </form>

          <div className="rounded-2xl border border-border bg-canvas p-4 space-y-3">
            <p className="text-xs font-semibold text-ink">Members (max 2)</p>
            <div className="flex items-center gap-3">
              <Avatar name={profile?.full_name} url={profile?.avatar_url} size="sm" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">{profile?.full_name}</p>
                <p className="text-[11px] text-ink-subtle">@{profile?.username} • You</p>
              </div>
            </div>

            {partner ? (
              <div className="flex items-center gap-3 border-t border-border pt-3">
                <Avatar name={partner.full_name} url={partner.avatar_url} size="sm" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink">{partner.full_name}</p>
                  <p className="text-[11px] text-ink-subtle">@{partner.username} • Connected</p>
                </div>
              </div>
            ) : (
              <div className="border-t border-border pt-3 space-y-3">
                <p className="text-xs text-ink-muted">
                  Waiting for your partner to join. Generate a single-use code or invite link valid for 48 hours.
                </p>

                <button
                  type="button"
                  onClick={handleGenerateInvite}
                  disabled={generatingInvite}
                  className="btn-primary w-full text-xs"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {generatingInvite ? 'Generating code...' : 'Generate Partner Invitation'}
                </button>

                {inviteData && (
                  <div className="rounded-xl border border-blush bg-white p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[11px] text-ink-subtle">Invitation Code</p>
                        <p className="font-mono text-lg font-bold tracking-widest text-terracotta-dark">
                          {inviteData.code}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void copyText(inviteData.code, 'code')}
                        className="btn-secondary px-3 py-1.5 text-xs"
                      >
                        {copiedType === 'code' ? (
                          <Check className="h-3.5 w-3.5 text-sage-dark" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        Copy Code
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-border pt-2">
                      <span className="truncate text-[11px] text-ink-muted">{inviteUrl}</span>
                      <button
                        type="button"
                        onClick={() => void copyText(inviteUrl, 'link')}
                        className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-terracotta hover:text-terracotta-dark"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Copy Link
                      </button>
                    </div>

                    <p className="text-[10px] text-ink-subtle">
                      Expires {formatJakartaDateTime(inviteData.expires_at)} WIB • Single use only
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
