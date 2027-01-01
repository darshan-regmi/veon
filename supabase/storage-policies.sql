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

-- Admin uploads go through app/api/upload-url: it checks the caller's Firebase ID
-- token and admin role, then signs a URL for one new path with
-- SUPABASE_SERVICE_ROLE_KEY. The browser uploads with uploadToSignedUrl(), which
-- needs no `anon` policy.

-- STEP 1: safe now. Stops overwriting and deleting. Admin uploads keep working,
-- because they only write new paths (upsert is off).
create policy "veon: no client update" on storage.objects
  as restrictive for update to anon, authenticated
  using (bucket_id <> 'Veon');

create policy "veon: no client delete" on storage.objects
  as restrictive for delete to anon, authenticated
  using (bucket_id <> 'Veon');

-- STEP 2: stops direct uploads from the browser. Run only after the deployed site
-- has SUPABASE_SERVICE_ROLE_KEY set and an admin upload has succeeded through it.
--
-- create policy "veon: no client insert" on storage.objects
--   as restrictive for insert to anon, authenticated
--   with check (bucket_id <> 'Veon');
