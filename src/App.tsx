import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { isSupabaseConfigured } from '@/lib/supabase';
import { AuthProvider, useAuth } from '@/contexts/AuthContext';
import { ToastProvider } from '@/contexts/ToastContext';
import { SupabaseSetupNotice } from '@/components/common/SupabaseSetupNotice';
import { BrandLogo } from '@/components/common/BrandLogo';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { OnboardingWorkspacePage } from '@/pages/auth/OnboardingWorkspacePage';
import { DashboardPage } from '@/pages/dashboard/DashboardPage';
import { TasksPage } from '@/pages/tasks/TasksPage';
import { CalendarPage } from '@/pages/calendar/CalendarPage';
import { MoodPage } from '@/pages/mood/MoodPage';
import { NotesPage } from '@/pages/notes/NotesPage';
import { MemoriesPage } from '@/pages/memories/MemoriesPage';
import { ActivityPage } from '@/pages/activity/ActivityPage';
import { SettingsPage } from '@/pages/settings/SettingsPage';

function FullScreenLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-canvas">
      <BrandLogo />
      <div className="h-1.5 w-36 overflow-hidden rounded-full bg-muted">
        <div className="h-full w-1/2 animate-pulse rounded-full bg-terracotta" />
      </div>
    </div>
  );
}

function ProtectedAppRoute({ children }: { children: React.ReactNode }) {
  const { user, couple, loading, workspaceLoading } = useAuth();
  const location = useLocation();

  if (loading || workspaceLoading) {
    return <FullScreenLoader />;
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location.pathname + location.search }} replace />;
  }

  if (!couple) {
    return <OnboardingWorkspacePage />;
  }

  return <>{children}</>;
}

function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <FullScreenLoader />;
  if (user) return <Navigate to="/" replace />;
  return <>{children}</>;
}

function InviteCapture() {
  const location = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const code = params.get('invite') || params.get('code');
    if (code) {
      localStorage.setItem('pending_invite_code', code.trim().toUpperCase());
    }
  }, [location.search]);
  return null;
}

export function App() {
  if (!isSupabaseConfigured) {
    return <SupabaseSetupNotice />;
  }

  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <InviteCapture />
          <Routes>
            <Route
              path="/login"
              element={
                <PublicOnlyRoute>
                  <LoginPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/register"
              element={
                <PublicOnlyRoute>
                  <RegisterPage />
                </PublicOnlyRoute>
              }
            />
            <Route
              path="/forgot-password"
              element={
                <PublicOnlyRoute>
                  <ForgotPasswordPage />
                </PublicOnlyRoute>
              }
            />
            <Route path="/reset-password" element={<ResetPasswordPage />} />

            <Route
              path="/"
              element={
                <ProtectedAppRoute>
                  <AppLayout />
                </ProtectedAppRoute>
              }
            >
              <Route index element={<DashboardPage />} />
              <Route path="tasks" element={<TasksPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="mood" element={<MoodPage />} />
              <Route path="notes" element={<NotesPage />} />
              <Route path="memories" element={<MemoriesPage />} />
              <Route path="activity" element={<ActivityPage />} />
              <Route path="settings" element={<SettingsPage />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
