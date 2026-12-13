-- Close write/read access that was open to anonymous visitors.
--
-- These policies were declared without TO, which means role "public" (anon included),
-- with USING/WITH CHECK (true). Without logging in, anyone holding the public anon key
-- could read, change and delete every checklist record and document version, create
-- notifications shown to users, and feed the AI/knowledge tables.
--
-- Each policy keeps its condition and only changes who it applies to:
--   * user-facing data and notifications -> authenticated (signed-in users behave as before);
--   * backup_logs updates -> service_role (backend jobs only).
-- Edge functions use the service role, which bypasses RLS, so they are not affected.
-- Insert-only telemetry tables (error_logs, analytics_events, ...) stay open on purpose:
-- the app records errors before sign-in.
--
-- Idempotent: a policy that does not exist is skipped.

DO $$
DECLARE
  p record;
BEGIN
  FOR p IN
    SELECT * FROM (VALUES
      ('checklist_records',          'checklist_records_all',                    'authenticated'),
      ('document_versions',          'document_versions_all',                    'authenticated'),
      ('intelligent_notifications',  'System can create notifications',          'authenticated'),
      ('real_time_notifications',    'System can create notifications',          'authenticated'),
      ('price_notifications',        'System can create notifications',          'authenticated'),
      ('peotram_ai_analysis',        'System can create PEOTRAM AI analysis',    'authenticated'),
      ('global_knowledge',           'Anyone can insert global knowledge',       'authenticated'),
      ('local_knowledge',            'Anyone can insert local knowledge',        'authenticated'),
      ('learning_events',            'Anyone can insert learning events',        'authenticated'),
      ('ia_suggestions_log',         'System can create suggestions',            'authenticated'),
      ('backup_logs',                'Service role can update backup logs',      'service_role')
    ) AS t(tbl, pol, target)
  LOOP
    IF EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = p.tbl AND policyname = p.pol
    ) THEN
      EXECUTE format('ALTER POLICY %I ON public.%I TO %I', p.pol, p.tbl, p.target);
    END IF;
  END LOOP;
END;
$$;
