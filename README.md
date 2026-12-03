# Shared Daily Planner

> *"A little space for our everyday moments."*

Shared Daily Planner is a full-stack productivity and memory web application crafted specifically for two people (couples). It combines real-time presence and activity status, shared & personal daily tasks with ❤️ appreciation reactions, a synchronized Asia/Jakarta (WIB) calendar, daily mood check-ins, private personal notes, collaborative shared notes, a private photo memory gallery, an automated activity timeline, and real-time in-app notifications.

---

## Tech Stack

- **Frontend**: Vite, React 18, TypeScript, Tailwind CSS, Lucide React, React Router
- **Backend**: Supabase (PostgreSQL, Auth, Realtime, Storage, Row Level Security)
- **Deployment**: GitHub + Vercel (`vercel.json` SPA rewrites)

---

## Project Structure

```text
src/
  components/
    common/        # Avatar, BrandLogo, EmptyState, Modal, Skeleton, SupabaseSetupNotice
    tasks/         # TaskCard with Love Reaction animation
  contexts/        # AuthContext (session, couple workspace, presence), ToastContext
  hooks/           # useNotifications (Realtime notifications)
  layouts/         # AppLayout (Desktop sidebar, Mobile bottom nav, Header)
  lib/             # Supabase client initialization
  pages/
    auth/          # Login, Register, ForgotPassword, ResetPassword, OnboardingWorkspace
    dashboard/     # Welcome banner, live activity status, today's overview
    tasks/         # Two-column Daily Tasks with Love Reaction
    calendar/      # Monthly & Weekly calendar + Daily Agenda (Asia/Jakarta)
    mood/          # Daily mood check-in, partner mood, mood history
    notes/         # Private Personal Notes & Realtime Shared Notes with autosave
    memories/      # Private-bucket photo gallery with detail modal
    activity/      # Server-triggered timeline with user & type filters
    settings/      # Profile editing, avatar upload, couple invite code/link generator
  services/        # Modular Supabase queries & RPC calls
  types/           # TypeScript interfaces matching PostgreSQL schema
  utils/           # Asia/Jakarta date helpers & UI constants
supabase/
  migrations/      # 202612030001_initial_schema.sql
  schema.sql       # Complete schema, RPCs, triggers, RLS, storage, and realtime setup
```

---

## 1. Create a Supabase Project & Run Schema

1. Sign in at [supabase.com](https://supabase.com) and click **New project**.
2. Open **Project Settings → API** and copy:
   - **Project URL** → `VITE_SUPABASE_URL`
   - **anon / public** key → `VITE_SUPABASE_ANON_KEY`
3. Open **SQL Editor → New Query**, paste the full contents of `supabase/schema.sql`, and click **Run**.
   - This creates all 14 tables (`profiles`, `couples`, `couple_members`, `couple_invitations`, `activity_status`, `tasks`, `task_reactions`, `calendar_events`, `daily_moods`, `personal_notes`, `shared_notes`, `memories`, `activity_logs`, `notifications`).
   - Enables Row Level Security (RLS) on every table with non-recursive helper functions (`get_my_couple_id()`, `is_couple_member()`).
   - Creates `SECURITY DEFINER` RPCs for workspace creation and hashed single-use invitations (`create_couple_workspace`, `create_couple_invitation`, `accept_couple_invitation`).
   - Attaches server-side triggers to automatically record `activity_logs` and `notifications`.
   - Creates the private `memories` bucket (5 MB limit) and `avatars` bucket (2 MB limit) with workspace-scoped storage policies.
   - Enables `supabase_realtime` publication on all collaborative tables.

4. Verify in Supabase Dashboard:
   - **Database → Replication**: confirm `supabase_realtime` includes `activity_status`, `tasks`, `task_reactions`, `calendar_events`, `daily_moods`, `shared_notes`, `memories`, `activity_logs`, `notifications`.
   - **Storage → Buckets**: confirm `memories` is **Private** and `avatars` is **Public**.
   - **Authentication → Providers**: Email provider enabled.

---

## 2. Run Locally

```bash
# 1. Install dependencies
npm install

# 2. Create local environment file
cp .env.example .env
# Edit .env with your VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

# 3. Start development server
npm run dev
```

For production verification locally:

```bash
npm run lint
npm run build
npm run preview
```

---

## 3. Connect Two Partner Accounts

1. **User A** registers at `/register` and logs in.
2. On the **Couple Workspace Setup** screen, User A chooses **Create New Space** and enters a workspace name.
3. User A opens **Settings** (`/settings`) and clicks **Generate Partner Invitation** to get a single-use 8-character code (valid 48 hours) and shareable invite link (`https://your-domain/?invite=CODE`).
4. **User B** opens the link (or registers/logs in separately), chooses **Join with Code**, enters the invitation code, and clicks **Join Couple Workspace**.
5. Both accounts are now linked in the same 2-member workspace. Additional accounts cannot join the same couple (`enforce_max_two_couple_members` trigger).

---

## 4. Push to GitHub

```bash
git init
git add .
git commit -m "feat: initial Shared Daily Planner full-stack app"
git branch -M main
git remote add origin https://github.com/<your-username>/<your-repo>.git
git push -u origin main
```

---

## 5. Deploy to Vercel

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your GitHub repository.
2. Framework Preset: **Vite** (Build Command: `npm run build`, Output Directory: `dist`).
3. Add Environment Variables for **Production**, **Preview**, and **Development**:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**. (`vercel.json` handles SPA rewrites so refreshing `/tasks`, `/calendar`, `/memories`, etc. never returns 404.)
5. **Important — Update Supabase Auth URL Configuration**:
   - In Supabase Dashboard → **Authentication → URL Configuration**:
     - **Site URL**: `https://<your-vercel-app>.vercel.app`
     - **Redirect URLs**: add `https://<your-vercel-app>.vercel.app/**` and `http://localhost:5173/**`
   - If you add or edit Vercel environment variables later, trigger a **Redeploy** in Vercel.

---

## 6. Testing Realtime on Two Devices

1. Open your deployed Vercel URL in **Browser 1 (Desktop)** logged in as Account A, and **Browser 2 (Phone or Incognito)** logged in as Account B.
2. Change Account A's Activity Status on the Dashboard → verify Account B sees the status and online dot update immediately without refreshing.
3. Complete a task on Account A → verify Account B sees it complete and can click ❤️, triggering an instant heart count + notification on Account A.
4. Edit a Shared Note, add a Calendar Event, update Daily Mood, and upload a Memory photo → verify both devices stay synchronized with zero duplicates.
5. Verify **Personal Notes** created by Account A do **not** appear for Account B.
