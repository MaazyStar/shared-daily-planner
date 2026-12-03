import React from 'react';
import { Database, KeyRound } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

export const SupabaseSetupNotice: React.FC = () => {
  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-white p-7 shadow-card">
        <BrandLogo className="mb-6" />
        <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-blush-soft px-3 py-1 text-xs font-medium text-terracotta-dark">
          <Database className="h-3.5 w-3.5" />
          Supabase Configuration Required
        </div>
        <h1 className="font-serif text-3xl text-ink">
          Connect your Supabase backend
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-ink-muted">
          Shared Daily Planner stores all tasks, schedules, moods, notes, and memories securely in Supabase PostgreSQL. Add your project credentials to get started.
        </p>

        <div className="mt-5 space-y-3 rounded-2xl bg-canvas p-4 text-xs text-ink">
          <div className="flex items-start gap-2.5">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-terracotta" />
            <div>
              <p className="font-semibold">1. Create your .env file</p>
              <p className="mt-0.5 text-ink-muted">
                Copy <code>.env.example</code> to <code>.env</code> and set{' '}
                <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.
              </p>
            </div>
          </div>
          <div className="flex items-start gap-2.5">
            <Database className="mt-0.5 h-4 w-4 shrink-0 text-sage-dark" />
            <div>
              <p className="font-semibold">2. Run the database schema</p>
              <p className="mt-0.5 text-ink-muted">
                Execute <code>supabase/schema.sql</code> inside your Supabase SQL Editor, then restart the Vite dev server.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
