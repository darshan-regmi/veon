-- Write access for the public "Veon" bucket. Run by hand in the Supabase SQL editor.
--
-- The app signs users in with Firebase, so browser requests reach Supabase as
-- `anon`, and policies cannot check the Firebase role.
--
-- The policies below are RESTRICTIVE: they override any permissive policy on this
-- bucket whatever its name, and leave other buckets alone. The service role
-- bypasses them. Public file URLs keep working.
--
-- Check what exists first:
--   select policyname, permissive, cmd, roles, qual, with_check
--   from pg_policies where schemaname = 'storage' and tablename = 'objects';

-- STEP 1: safe now. Stops overwriting and deleting. Admin uploads keep working,
-- because lib/storage.ts only writes new paths (upsert is off).
-- Deploy that code change before running this.
create policy "veon: no client update" on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'Veon');

create policy "veon: no client delete" on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'Veon');

-- STEP 2: stops new uploads from the browser, INCLUDING the admin panel's.
-- Do not run until admin uploads go through a server route that
--   1. verifies the caller's Firebase ID token and that users/{uid}.role is "admin",
--   2. returns a signed upload URL made with SUPABASE_SERVICE_ROLE_KEY (server secret),
-- and the client uploads with uploadToSignedUrl().
--
-- create policy "veon: no client insert" on storage.objects
--   as restrictive for insert to anon, authenticated
--   with check (bucket_id <> 'Veon');
