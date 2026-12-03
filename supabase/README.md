# Supabase setup

Use the same Supabase project config followed from `phu-tan-help.html`.

## Environment

There are two projects, staging and production (see "CI/CD" in the root README). Copy `.env.example` to `.env.local` and point it at staging:

```bash
VITE_SUPABASE_URL=https://<staging-ref>.supabase.co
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
7. `supabase/requests_admin_lockdown_migration.sql` (after `roles_rls_migration.sql`, which defines `public.is_admin()`; re-run after every `schema.sql` run)
8. `supabase/galaxy_private_migration.sql` (after `roles_rls_migration.sql`; the `galaxy` row of `site_settings` and the `galaxy-feature-assets` bucket become admin only)
9. `supabase/public_contributors_migration.sql` (after `guest_submit_migration.sql`; masked contributor list)
10. `supabase/content_privacy_migration.sql` (after `roles_rls_migration.sql` and after the frontend that stops using `select *` is live; hides `uploader_phone` and unpublished rows from anon. Re-run, then 21, after adding a column to `content_items` or `vlog_reviews`)
11. `supabase/wish_usage_lockdown_migration.sql` (locks `wish_usage`, adds the per-IP limiter in schema `private`)
12. `supabase/storage_lockdown_migration.sql` (after `roles_rls_migration.sql`; re-run after `guest_bucket_migration.sql` or `guest_submit_migration.sql`)
13. `supabase/settings_admin_write_migration.sql` (after `roles_rls_migration.sql`; re-run after `public_tables_rls_migration.sql`)
14. `supabase/volunteers_lockdown_migration.sql` (after `roles_rls_migration.sql`; re-run after every `schema.sql` run and right after creating `volunteers`)
15. `supabase/public_forms_guard_migration.sql` (after 6, 7 and 11; re-run after creating `volunteers` or `request-photos`)
16. `supabase/request_photos_cleanup_migration.sql` (drops hand-made anon policies on `request-photos`)
17. `supabase/farm_diary_migration.sql` (after `roles_rls_migration.sql`; Sổ mùa vụ `farm_seasons`/`farm_entries` private per user, public `agri_alerts` managed by role `admin` or `extension`. Needs Phone (SMS) and/or Google enabled in Auth > Providers, and `https://tattantat67k1.web.app/mua-vu` in Auth > URL Configuration > Redirect URLs)
18. `supabase/tourism_migration.sql` (after 15; Du lịch & ẩm thực: public `places`, moderated `place_reviews`, private `place_submissions` with the contact phone; admin manages in `/admin/places`. Redeploy `submit-form` so it accepts `place_review` / `place_submission`)
19. `supabase/phu_tan_today_migration.sql` (after `roles_rls_migration.sql`; "Phú Tân hôm nay": `commodity_prices`, `gov_notices`, `local_events`. Public reads published rows, only role `admin` writes (via /admin/phu-tan-hom-nay). Seeds rows flagged `is_sample = true`, shown as "Dữ liệu mẫu" in the UI)
20. `supabase/content_admin_read_migration.sql` (after `roles_rls_migration.sql`, BEFORE deploying the frontend that reads posts/vlogs in /admin through `admin_content_items()` / `admin_vlog_reviews()`)
21. `supabase/content_phone_admin_only_migration.sql` (after 20 and after that frontend is live; `authenticated` (trader, user) can no longer read `uploader_phone`, admin reads it through the RPCs. Re-run with 10 after adding a column to `content_items` or `vlog_reviews`)
22. `supabase/citizen_reports_migration.sql` (after 6, 11, 15 and 17; Phản ánh – kiến nghị: table `citizen_reports` + history `citizen_report_events`, role `officer` with `profiles.hamlet`/`display_name`, private bucket `report-photos` (5 MB, images only), RPCs `get_citizen_report`, `list_public_citizen_reports`, `set_citizen_report_status`, `list_report_staff`). Grant officers with the SQL at the end of the file; they sign in at `/admin-login` and only see `/admin/phan-anh`.
23. `supabase/guest_bucket_private_migration.sql` (after 12 and after the frontend that previews guest files with signed URLs is live; makes `vlogs-posts-guest` private. Copy any guest file still used by a published post/vlog to `vlogs-posts` first, the migration stops otherwise)
24. `supabase/directory_migration.sql` (after `roles_rls_migration.sql`; Danh bạ xã: table `directory` (category, name, phone, zalo, address, hamlet, working hours, coordinates). Public reads `published` rows, only role `admin` writes (via /admin/danh-ba, incl. CSV import that upserts on category + name). Seeds the 6 national hotlines; local numbers come from UBND xã. Until it runs, /danh-ba shows those 6 numbers from a built-in fallback). Check with the anon key: `curl "$URL/rest/v1/directory?select=name" -H "apikey: $ANON"` returns the rows; a POST must be refused.

Turnstile captcha (off until keys exist): `supabase secrets set TURNSTILE_SECRET_KEY=...`, `supabase functions deploy submit-form`, build with `VITE_TURNSTILE_SITE_KEY`, deploy the frontend, then run `UPDATE private.app_flags SET enabled = true WHERE name = 'captcha_required';`

25. `supabase/guest_upload_lockdown_migration.sql` (LAST step of the Turnstile rollout below; re-run after 15, which sets `vlogs-posts-guest` back to 10 MB). Guests can no longer INSERT into `vlogs-posts-guest` or `request-photos`; uploads go through the Edge Function `guest-upload` (Turnstile once per batch, at most 300 files/hour/IP, 5 MB/file enforced by the bucket, server-chosen paths, signed upload tokens). Check with the anon key: a direct `POST $URL/storage/v1/object/vlogs-posts-guest/x.webp` must be refused; the /submit form (post with image, vlog with MP4 and with an HLS folder) must still work.

Guest uploads rollout, in this order: `supabase secrets set TURNSTILE_SECRET_KEY=...` → `supabase functions deploy guest-upload submit-form` → build with `VITE_TURNSTILE_SITE_KEY` and deploy the frontend → smoke test the form → run 25. Without the site key the frontend still uploads directly, so running 25 first breaks guest uploads.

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

## Rotating exposed credentials

The old admin delete password was committed to this public repo and was readable with the anon key. Treat it as compromised: removing it from files does not remove it from git history.

1. Run `requests_admin_lockdown_migration.sql`. It deletes the `admin_delete_password` row; the password is not replaced, deleting now depends on the admin role.
2. If that password was reused on any account (Supabase Auth admin, email, Firebase), change it there and sign out the other sessions.
3. If a database password or the `service_role` / JWT secret was ever committed or shared, rotate it in the Supabase dashboard (Database and API key settings), then update `VITE_SUPABASE_ANON_KEY` if the anon key changed and redeploy. The anon key alone is public by design; RLS is what protects the data.

Check the result with the anon key. `admin_settings`, `requests` and `citizen_reports` must answer with a permission error:

```bash
curl "$VITE_SUPABASE_URL/rest/v1/admin_settings?select=row_key" -H "apikey: $VITE_SUPABASE_ANON_KEY"
curl "$VITE_SUPABASE_URL/rest/v1/requests?select=id" -H "apikey: $VITE_SUPABASE_ANON_KEY"
curl "$VITE_SUPABASE_URL/rest/v1/citizen_reports?select=id" -H "apikey: $VITE_SUPABASE_ANON_KEY"
# Public RPCs must work and never return contact_phone:
curl "$VITE_SUPABASE_URL/rest/v1/rpc/list_public_citizen_reports" -X POST -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "content-type: application/json" -d '{}'
# Listing report photos must return only photos of reports approved for the public map, and result photos (bucket is private):
curl "$VITE_SUPABASE_URL/storage/v1/object/list/report-photos" -X POST -H "apikey: $VITE_SUPABASE_ANON_KEY" -H "authorization: Bearer $VITE_SUPABASE_ANON_KEY" -H "content-type: application/json" -d '{"prefix":"reports"}'
```

In the SQL Editor, confirm no public UPDATE or DELETE policy is left under another name:

```sql
select tablename, policyname, cmd, roles, qual from pg_policies
where tablename in ('admin_settings', 'requests', 'objects') order by 1, 2;
```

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
