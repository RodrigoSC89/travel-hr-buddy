-- PEOTRAM audit evidence must not be readable by anyone holding a URL.
-- The bucket was public with a SELECT policy open to every role (including anon), so
-- photos and documents were served without login. The app now stores object paths and
-- shows them through short-lived signed URLs; older rows that hold the old public URL
-- are converted to paths when displayed (src/lib/storage/private-evidence.ts).
--
-- Residual (needs an ownership/organization rule decision): any authenticated user can
-- still update or delete any object in this bucket, as before.

UPDATE storage.buckets SET public = false WHERE id = 'peotram-evidence';

DROP POLICY IF EXISTS "Anyone can view PEOTRAM evidence" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can view PEOTRAM evidence" ON storage.objects;
CREATE POLICY "Authenticated users can view PEOTRAM evidence"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'peotram-evidence');
