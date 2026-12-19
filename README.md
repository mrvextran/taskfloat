# TaskFloat

> Your tasks. Always in sight.

TaskFloat is a lightweight, modern task-management application built for Windows featuring an always-on-top desktop overlay, secure cloud synchronisation via Supabase, local persistence, subtasks, and automated reminders.

---

## Features

- **Floating Desktop Overlay:** A sleek, opaque, always-on-top window that keeps pending tasks visible above all other windows.
- **Subtasks & Two-Section Workflow:** Add and check off subtasks for each task, with clear separation between pending **To-Do** items and recently **Completed** tasks (last 24 hours).
- **Cloud Synchronisation & RLS:** Secure multi-user cloud sync backed by PostgreSQL and Row Level Security (RLS) via Supabase.
- **Local Persistence & Auto-Start:** Offline-first local JSON storage (`taskfloat-data.json`) with an option to automatically launch TaskFloat when Windows starts.
- **Sleek Dark Theme:** Modern obsidian black UI.

---

## Tech Stack

- **Desktop Framework:** Electron (Node.js & Chromium)
- **Cloud Backend:** Supabase (PostgreSQL & Realtime)
- **Packaging:** `electron-builder`

---

## Project Structure

```text
TaskFloat/
├── src/
│   ├── assets/       # App icons & SVG assets
│   ├── index.html    # Main application window UI
│   ├── overlay.html  # Floating desktop overlay UI
│   ├── main.js       # Electron main process (Windows, Tray, IPC)
│   ├── preload.js    # Secure IPC bridge
│   ├── renderer.js   # Main window application logic
│   ├── overlay-renderer.js # Overlay window logic
│   ├── storage.js    # Local JSON persistence & Supabase sync
│   └── supabase.js   # Supabase client configuration
├── .env.example      # Environment variables template
├── .gitignore
├── MOBILE_TODO.md    # Android companion app roadmap
└── TASKFLOAT_SPEC.md # Original project specification
```

---

## Getting Started & Development

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/mrvextran/taskfloat.git
cd TaskFloat
npm install
```

### 2. Configure Supabase Environment Variables

Copy `.env.example` to `.env`:
```bash
cp .env.example .env
```
Edit `.env` and add your Supabase project credentials:
```env
SUPABASE_URL=https://your-project-id.supabase.co
SUPABASE_ANON_KEY=your-supabase-anon-key
```

### 3. Run in Development Mode

```bash
npm start
```

---

## Production Build

To package TaskFloat into a standalone Windows installer (`.exe`) and portable executable:

```bash
npm run build
```

The generated installer and binaries will be available inside the `dist/` directory. *(Note: `dist/` and build artifacts are git-ignored and not tracked in source control).*

---

## Supabase Database Setup & RLS

1. Create a `tasks` table in your Supabase SQL Editor with subtasks support:
```sql
create table tasks (
  id text primary key,
  title text not null,
  description text,
  completed boolean default false,
  scheduled_date date,
  reminder_time text,
  completed_at timestamp with time zone,
  subtasks jsonb default '[]'::jsonb,
  user_id uuid references auth.users(id),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (RLS)
alter table tasks enable row level security;

-- Policy ensuring authenticated users can only manage their own tasks
create policy "Users can manage their own tasks"
on tasks
for all
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);
```

---

## Auto-Start Feature

TaskFloat supports starting automatically when Windows boots up:
- **Local Persistence:** Your preference is saved locally in `taskfloat-data.json`.
- **Implementation:** When enabled in **Settings** ("Start with Windows"), Electron utilizes `app.setLoginItemSettings()` to register the application executable (`process.execPath`) securely into Windows startup registry/items.

---

## License

MIT
