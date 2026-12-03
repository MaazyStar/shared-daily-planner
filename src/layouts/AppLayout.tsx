import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Bell,
  CalendarDays,
  Camera,
  CheckCheck,
  CheckSquare,
  Clock,
  Home,
  LogOut,
  NotebookPen,
  Settings,
  Smile,
  UserPlus,
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/hooks/useNotifications';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Avatar } from '@/components/common/Avatar';
import { formatJakartaFullDate, formatRelativeTime, getJakartaGreeting } from '@/utils/date';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: Home, end: true },
  { to: '/tasks', label: 'Tasks', icon: CheckSquare },
  { to: '/calendar', label: 'Calendar', icon: CalendarDays },
  { to: '/mood', label: 'Mood', icon: Smile },
  { to: '/notes', label: 'Notes', icon: NotebookPen },
  { to: '/memories', label: 'Memories', icon: Camera },
  { to: '/activity', label: 'Activity', icon: Clock },
  { to: '/settings', label: 'Settings', icon: Settings },
];

const MOBILE_NAV_ITEMS = NAV_ITEMS.slice(0, 6); // Dashboard, Tasks, Calendar, Mood, Notes, Memories (+ Activity/Settings in header)

export const AppLayout: React.FC = () => {
  const { profile, partner, couple, user, onlineUserIds, signOut } = useAuth();
  const { notifications, unreadCount, markRead, markAllRead } = useNotifications(
    user?.id,
    couple?.id
  );
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const firstName = profile?.full_name?.split(' ')[0] || 'Friend';

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-border bg-white/80 backdrop-blur-md lg:flex">
        <div className="border-b border-border px-5 py-5">
          <BrandLogo />
        </div>

        {couple && (
          <div className="mx-4 mt-4 rounded-2xl border border-border bg-canvas/80 p-3.5">
            <p className="text-[11px] font-medium uppercase tracking-wider text-ink-subtle">
              Shared Space
            </p>
            <p className="mt-0.5 truncate text-sm font-semibold text-ink">{couple.name}</p>
            <div className="mt-2.5 flex items-center gap-2">
              <div className="flex -space-x-2">
                <Avatar
                  name={profile?.full_name}
                  url={profile?.avatar_url}
                  size="sm"
                  isOnline={user ? onlineUserIds.includes(user.id) : true}
                />
                {partner ? (
                  <Avatar
                    name={partner.full_name}
                    url={partner.avatar_url}
                    size="sm"
                    isOnline={onlineUserIds.includes(partner.id)}
                  />
                ) : (
                  <button
                    type="button"
                    onClick={() => navigate('/settings')}
                    title="Invite your partner"
                    className="flex h-8 w-8 items-center justify-center rounded-full border border-dashed border-terracotta bg-blush-soft text-terracotta-dark hover:bg-blush"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <span className="truncate text-xs text-ink-muted">
                {partner ? `${firstName} & ${partner.full_name.split(' ')[0]}` : 'Waiting for partner'}
              </span>
            </div>
          </div>
        )}

        <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-blush-soft text-terracotta-dark shadow-xs'
                      : 'text-ink-muted hover:bg-muted/70 hover:text-ink'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-border p-4">
          <button
            type="button"
            onClick={signOut}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-ink-muted transition-colors hover:bg-muted/70 hover:text-ink"
          >
            <LogOut className="h-4 w-4" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-h-screen flex-col lg:pl-64">
        {/* Top Header */}
        <header className="sticky top-0 z-20 border-b border-border bg-canvas/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <div className="lg:hidden">
                <BrandLogo compact />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-ink-muted">
                  {formatJakartaFullDate()}
                </p>
                <p className="truncate text-sm font-semibold text-ink sm:text-base">
                  {getJakartaGreeting()}, {firstName}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              {/* Both user avatars in header */}
              <div className="hidden items-center -space-x-2 sm:flex">
                <Avatar
                  name={profile?.full_name}
                  url={profile?.avatar_url}
                  size="sm"
                  ringColor="terracotta"
                />
                {partner && (
                  <Avatar
                    name={partner.full_name}
                    url={partner.avatar_url}
                    size="sm"
                    ringColor="sage"
                  />
                )}
              </div>

              {/* Notifications Bell */}
              <div className="relative" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-white text-ink-muted transition-colors hover:bg-muted hover:text-ink"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-terracotta px-1 text-[10px] font-bold text-white">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-border bg-white p-3 shadow-float animate-fade-up">
                    <div className="mb-2 flex items-center justify-between px-1">
                      <span className="text-xs font-semibold text-ink">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllRead}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-terracotta hover:text-terracotta-dark"
                        >
                          <CheckCheck className="h-3.5 w-3.5" />
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-72 space-y-1.5 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="py-6 text-center text-xs text-ink-subtle">
                          No notifications yet. Moments from your partner will appear here.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => void markRead(n.id)}
                            className={`w-full rounded-xl p-2.5 text-left transition-colors ${
                              n.is_read
                                ? 'bg-transparent hover:bg-canvas'
                                : 'bg-blush-soft/60 hover:bg-blush-soft'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs leading-relaxed text-ink">{n.message}</p>
                              {!n.is_read && (
                                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-terracotta" />
                              )}
                            </div>
                            <p className="mt-1 text-[10px] text-ink-subtle">
                              {formatRelativeTime(n.created_at)}
                            </p>
                          </button>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Profile Menu */}
              <div className="relative" ref={profileRef}>
                <button
                  type="button"
                  onClick={() => setProfileMenuOpen((prev) => !prev)}
                  className="flex items-center gap-2 rounded-xl border border-border bg-white p-1 pr-2.5 transition-colors hover:bg-muted"
                  aria-label="Profile menu"
                >
                  <Avatar name={profile?.full_name} url={profile?.avatar_url} size="sm" />
                  <span className="hidden text-xs font-medium text-ink sm:inline">
                    {firstName}
                  </span>
                </button>

                {profileMenuOpen && (
                  <div className="absolute right-0 mt-2 w-52 rounded-2xl border border-border bg-white p-2 shadow-float animate-fade-up">
                    <div className="border-b border-border px-2.5 py-2 mb-1">
                      <p className="truncate text-xs font-semibold text-ink">
                        {profile?.full_name}
                      </p>
                      <p className="truncate text-[11px] text-ink-subtle">
                        @{profile?.username}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/activity');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-muted hover:bg-muted hover:text-ink lg:hidden"
                    >
                      <Clock className="h-4 w-4" />
                      Activity History
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-ink-muted hover:bg-muted hover:text-ink"
                    >
                      <Settings className="h-4 w-4" />
                      Profile & Workspace
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setProfileMenuOpen(false);
                        void signOut();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-xs font-medium text-terracotta-dark hover:bg-blush-soft/70"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 sm:px-6 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden">
        <div className="mx-auto flex max-w-lg items-center justify-around">
          {MOBILE_NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `flex min-w-[52px] flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-medium transition-colors ${
                    isActive ? 'text-terracotta-dark bg-blush-soft/60' : 'text-ink-muted'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
