# Supabase setup

Use the same Supabase project config followed from `phu-tan-help.html`.

## Environment

Create `.env.local` for local development if you want to override the built-in fallback config:

```bash
VITE_SUPABASE_URL=https://qwgqgqdtgwkqcbosyqtl.supabase.co
VITE_SUPABASE_ANON_KEY=your-public-anon-key
```

## SQL order

Run these files in Supabase SQL Editor:

1. `supabase/schema.sql`
2. `supabase/seed.sql`
3. `supabase/seed_content.sql`
4. `supabase/admin_settings_lockdown_migration.sql` (re-run after every `schema.sql` run, which recreates the public read policy)
5. `supabase/public_tables_rls_migration.sql` (after `vlog_category_migration.sql`; blocks public writes on `site_settings`, `ai_agents`, `vlog_categories`)
6. `supabase/roles_rls_migration.sql` (after every file above, `guest_*`, `trading_schema.sql`; defines `public.is_admin()`; re-run after re-running any older migration, which recreates the "Authenticated can manage" policies)

`schema.sql` creates:

- `site_settings`
- `content_sections`
- `content_items`
- `vlog_reviews`
- `vlog_locations`
- `newsletter_subscribers`
- `requests`
- `volunteers`
- `admin_settings`
- storage bucket `request-photos`

`seed.sql` adds the core section metadata and hero/newsletter config. Never put a password in SQL files or client code: this repo is public.

`seed_content.sql` adds all homepage/list items and vlog timestamp locations so the app can render from Supabase immediately.

## Roles (`/admin`, `/trading`)

`profiles(user_id, role)` holds `admin`, `trader` or `user`; no row means no access. Clients can only read their own row.

Deploy order: run `roles_rls_migration.sql`, grant roles, then deploy the frontend. Until roles are granted nobody can enter `/admin` or `/trading`.

```sql
insert into public.profiles (user_id, role)
select id, 'admin' from auth.users where email = 'admin@example.com'
on conflict (user_id) do update set role = excluded.role;
```

Create accounts in the dashboard (Authentication > Users > Add user), and turn off Authentication > Sign In / Providers > "Allow new users to sign up". Review existing accounts first: anyone could register before.

## Frontend query layer

The frontend service layer is in `src/lib/phuTanApi.ts`.

It includes:

- content section queries with mock fallback
- hero/newsletter config queries
- vlog review and timestamp location queries
- newsletter subscription insert
- help request CRUD helpers
- request photo upload helpers
- volunteer insert helpers


## AI proxy (Edge Function `gemini-proxy`)

The Gemini key only exists as an Edge Function secret. Never put it in a `VITE_*` variable or in `.env.local`.

1. Run `supabase/ai_usage_migration.sql` (daily quota table + `consume_ai_quota`).
2. Set the secret: `supabase secrets set --project-ref <ref> GEMINI_API_KEY=...`
   Optional: `AI_IP_DAILY_LIMIT` (default 60), `AI_GLOBAL_DAILY_LIMIT` (default 2000), `ALLOWED_ORIGINS` (comma-separated).
3. Deploy: `supabase functions deploy gemini-proxy --use-api --project-ref <ref>`

Contract: `POST /functions/v1/gemini-proxy` with the anon key and
`{ task: "chat"|"wish"|"newspaper"|"kids"|"menu", model, contents }`.
`chat` and `wish` stream Gemini SSE, the others return Gemini JSON.
Errors: `{ error: { code, status, message, details? } }` with status `INVALID_ARGUMENT` (400),
`ORIGIN_NOT_ALLOWED` (403), `INPUT_TOO_LONG` (413), `DAILY_LIMIT` / `RESOURCE_EXHAUSTED` (429), `UNAVAILABLE` (502/503).

Tests: `node --test supabase/functions/gemini-proxy/handler.test.ts`
