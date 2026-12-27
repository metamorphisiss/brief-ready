# BriefReady

Paste what your client sent. See what was confirmed, what's unclear and what's missing, with their exact words as proof.
*Never let an assumption pass as a requirement.*

Build plan: [docs/BUILD_PROMPT.md](docs/BUILD_PROMPT.md). Decisions and assumptions: [docs/DECISIONS.md](docs/DECISIONS.md).

## Status

**All phases are built.** Foundation and sign-in, the rules engine in `packages/engine` (300+ tests), the paste bar, review cards, editable brief and checklist, client questions and messages by topic, the optional AI check (a free-model chain, your own key or a local model, always behind a validator that rejects any quote not found in the original), the three named improvements (change history, share-and-answer link, vagueness insights), Home with folders, calendar and reminders, the quote generator with a payment plan and Earnings, assets, an inspiration board, the hosting and domain tab, and the landing page. Stretch items built: Hinglish vague words, a builder-prompt export, reading a chat screenshot in the browser, and a local AI mode. With no AI keys the app runs on rules alone.

Read these next: `docs/DEMO_SCRIPT.md` (a 3-minute walkthrough), `docs/PRIVACY.md`, `docs/EVAL.md`, `docs/DECISIONS.md`.

**Not verified, because it needs your keys:** sign-up and sign-in against a real Supabase project, the hosted free AI chain against live providers (OpenRouter, Cloudflare and Gemini request shapes and model ids are untested), and the share link on a real server (it keeps data in memory, so it resets on restart).

## Run it

```powershell
cd apps/web
copy .env.example .env.local   # then fill in the Supabase values (see below)
npm install
npm run dev                    # http://localhost:3000
```

Without Supabase keys the app still runs in **preview mode**: the signed-in pages open without a login and the top bar says so. Sign-in needs the keys.

## Supabase setup (new API keys, not the legacy anon / service_role keys)

1. Create a project at supabase.com.
2. **Project Settings → API Keys:** create a publishable key (`sb_publishable_…`) and a secret key (`sb_secret_…`).
3. Put them in `apps/web/.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_URL`: your project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the publishable key (safe in the browser)
   - `SUPABASE_SECRET_KEY`: the secret key (server only; Supabase rejects it in a browser)
4. **SQL editor:** run the migrations in `supabase/migrations/` in order:
   - `0001_profiles.sql` — user profiles
   - `0002_ai_usage.sql` — daily AI usage counters and RPCs
   - `0003_share_links.sql` — client share links and answer submission RPC
   - `0004_service_role_grants.sql` — explicit `service_role` grants
   - `0005_projects.sql` — synced account projects
   - `0006_share_links_cleanup.sql` — expiry index, active-only submission check, and cleanup RPC (optional `pg_cron` comment inside)
   - `0007_handover_packs.sql` — client handover pages
5. **Authentication → URL configuration:** add `http://localhost:3000/auth/callback` to the redirect URLs.
6. **Authentication → Providers:** enable Email.

Free Supabase projects pause when idle; open the dashboard to wake one before a demo.

## Layout

```
apps/web/            Next.js 16 app (App Router, Tailwind 4)
  app/(marketing)/   landing page (dark teal and orange, animated)
  app/(auth)/        login, signup, server actions
  app/(app)/         signed-in shell: home, new, earnings, settings, styleguide
  components/ui/     Button, Chip, Card, Field, Tabs, Dialog, Toast, Tooltip, icons
  components/shell/  TopBar with pill navigation, bottom tab bar (phones)
  components/landing/ landing page and its hero art
  components/home/   Home: folders (React Bits Folder), calendar, money strip
  components/project/ project page: overview, quote, assets, hosting, history
  lib/supabase/      env, browser, server, admin (secret key) clients
  proxy.ts           session refresh + route guard (Next 16 name for middleware)
  styles/tokens.css  the only place hex codes live
packages/engine/     pure TypeScript engine (phase 1)
supabase/migrations/ SQL
docs/                build prompt, decisions
```
