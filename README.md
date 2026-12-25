# Regent Exam Verify

A staff-only web application for eligible-student rosters, approved student IDs, exam sessions, identity verification, and attendance at Regent University College of Science and Technology.

## What is included

- React/Vite SPA with responsive staff workspaces for System Admins, Exam Officers, Accounts Office staff, and Invigilators.
- Supabase Auth sign-in, mandatory first-login password changes, database-enforced roles, and row-level security.
- CSV roster import, validated student-ID preview/import, exam schedule and attendance management, and separate CSV exports.
- Authenticated Supabase Edge Functions for staff creastion, protected staff-account management, and password-change completion.
- `supabase/migrations/20261225000000_initial_schema.sql`, the rerunnable schema, RLS policy, audit-trigger, and RPC setup.

The supplied logo image is saved as `public/regent-logo.jpg` and served locally; the app does not load the logo from a remote URL at runtime.

Styling uses Tailwind CSS v4 utilities. The Regent palette is configured in `src/index.css` with primary `#0A2B1A`, primary-light `#154432`, secondary `#650C12`, accent `#C79B3C`, and surface `#F8F9FB`.

## Run locally

1. Install Node.js 20.19+ (or 22.12+) and npm.
2. Install dependencies:

   ```powershell
   npm install
   ```

3. Copy `.env.example` to `.env.local`. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to the Supabase project's URL and publishable/anon key. These are the only Supabase values used by browser code.
4. Start Vite:

   ```powershell
   npm run dev
   ```

The login flow remains unavailable until a Supabase project has been configured and the database setup below has been applied.

For a read-only visual preview before Supabase is configured, start Vite and open `/preview/accounts_office`, `/preview/exam_officer`, `/preview/invigilator`, or `/preview/system_admin`. These development-only routes use sample data; changes are disabled, and preview routes are not available in production.

## Project structure

```text
src/
  auth/          Auth provider, route guards, auth hooks
  components/    Shared page headers, footers, branding, and staff form
    workspace/   Shared workspace presentation components
  layouts/       Authenticated workspace shell
  lib/           Supabase client and shared utilities
  pages/         Independent public and role-specific page implementations
    accounts/    Accounts roster page
    officer/     Exam Officer page
    invigilator/ Invigilator page
    admin/       System Admin page
  services/      CSV, attendance RPCs, and workspace formatting helpers
supabase/
  migrations/    Versioned database schema and RLS
  functions/     JWT-verified Edge Functions
```

All application styling is expressed with Tailwind utilities. `src/index.css` contains only Tailwind's import and the Regent theme tokens; Tailwind CSS v4 is integrated through `@tailwindcss/vite`, so this setup does not need a separate `tailwind.config.js` or `postcss.config.js`.

## Supabase project setup

1. Create a Supabase project and keep its database and Auth configuration private to the university. Do not enable public student lookup or unrestricted public sign-up.
2. Install the [Supabase CLI](https://supabase.com/docs/guides/cli), authenticate, and link this local project:

   ```powershell
   supabase login
   supabase link --project-ref <project-ref>
   ```

3. Apply the migration with `supabase db push --project-ref <project-ref>`. Alternatively, in the Supabase Dashboard **SQL Editor**, run the complete [`initial schema migration`](./supabase/migrations/20261225000000_initial_schema.sql). The SQL is safe to rerun.
4. Create the first trusted staff Auth user in **Authentication → Users**. Use a unique university-controlled email and a strong password known only to that administrator. Then, in SQL Editor, replace the three example values below with the trusted account's actual details and run this deliberate one-time promotion:

   ```sql
   insert into public.users (id, surname, other_names, email, role, must_change_password, is_active)
   select id, 'Trusted surname', 'Trusted other names', lower(email), 'system_admin', false, true
   from auth.users
   where lower(email) = lower('trusted-admin@example.edu')
   on conflict (id) do update
     set role = 'system_admin', must_change_password = false, is_active = true;
   ```

   Confirm the email and resulting profile before signing in. There is no shared/default administrator password. Use the same individually controlled password set for that Auth user.
5. Deploy all three functions from the project root. `supabase/config.toml` enables JWT verification; do not deploy them with JWT verification disabled.

   ```powershell
   supabase functions deploy create-user --project-ref <project-ref>
   supabase functions deploy staff-manage --project-ref <project-ref>
   supabase functions deploy password-change-complete --project-ref <project-ref>
   ```

   The functions use Supabase's server-side `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY` environment values. If the project has overridden function secrets, restore these values through the Supabase Dashboard/CLI secrets manager. The service-role key belongs only in the Edge Function environment; never put it in `.env.local`, Vite variables, source files, or browser requests.
6. Put the project's URL and publishable/anon key in `.env.local`, restart Vite, and sign in with the trusted System Admin account.

## First staff accounts and temporary passwords

- A System Admin can create Exam Officer, Accounts Officer, and Invigilator accounts. An Exam Officer can create only Accounts Officer and Invigilator accounts.
- Enter a unique university email, names, and a temporary password of at least 12 characters with confirmation. The new user must change it before any workspace or application data is available.
- Deliver each temporary password to its named staff member using a separate secure channel approved by the university. The app does not store it in the profile or audit log, return it from the creation function, or provide a shared default credential.
- Suspended profiles are retained for audit/history and cannot access application data. Reactivation and profile changes require a System Admin; no admin can manage their own record or another System Admin through the app.

## CSV formats

- Accounts roster import: `surname,other_names,programme`
- Exam Officer approved-ID import: `student_id,surname,other_names,programme`

Headers are case-insensitive. Bulk ID import is all-or-nothing: every row must match exactly one eligible roster student, and duplicates/unmatched rows must be corrected before import. The Accounts Office form never asks for student IDs.

## Checks

```powershell
npm run lint
```

Use the Supabase SQL Editor to apply the database script before exercising authenticated workflows. The browser client uses RLS; staff creation/profile-management and the first-login completion endpoint additionally verify the caller's JWT and current active database profile server-side.
# rucst-verification-attendance
