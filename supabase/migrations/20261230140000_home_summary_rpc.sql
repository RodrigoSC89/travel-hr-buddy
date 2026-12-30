-- Home summary: one read for the counts the home widgets used to fetch separately
-- (Situation Room: 11 requests; Operational Radar: 6; vessel risk "has records": 4).
--
-- SECURITY INVOKER: every count runs with the caller's permissions, so row level security
-- applies exactly as it did for the separate reads. No defaults are invented: an empty
-- table gives total 0 (the app shows "—"), never a score.
-- Idempotent (CREATE OR REPLACE). The app falls back to the separate reads while this
-- function does not exist, so it can be applied before or after the code is published.
-- Rollback: DROP FUNCTION IF EXISTS public.get_home_summary();

CREATE OR REPLACE FUNCTION public.get_home_summary()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'situation', jsonb_build_object(
      'open_alerts',          (SELECT count(*) FROM soc_alerts WHERE resolved_at IS NULL),
      'open_alerts_critical', (SELECT count(*) FROM soc_alerts WHERE resolved_at IS NULL AND severity = 'critical'),
      'open_alerts_high',     (SELECT count(*) FROM soc_alerts WHERE resolved_at IS NULL AND severity = 'high'),
      'open_ncs',             (SELECT count(*) FROM non_conformities WHERE status IN ('open', 'in_progress')),
      'open_ncs_critical',    (SELECT count(*) FROM non_conformities WHERE status IN ('open', 'in_progress') AND severity = 'critical'),
      'pending_mmi',          (SELECT count(*) FROM mmi_maintenance_jobs WHERE status = 'pending'),
      'expiring_certs_30d',   (SELECT count(*) FROM certificates WHERE expiry_date > now() AND expiry_date < now() + interval '30 days'),
      'overdue_tasks',        (SELECT count(*) FROM maintenance_tasks WHERE status = 'overdue'),
      'active_voyages',       (SELECT count(*) FROM voyage_plans WHERE status = 'active'),
      'any_alerts',           EXISTS (SELECT 1 FROM soc_alerts),
      'any_ncs',              EXISTS (SELECT 1 FROM non_conformities),
      'any_certs',            EXISTS (SELECT 1 FROM certificates),
      'any_mmi',              EXISTS (SELECT 1 FROM mmi_maintenance_jobs),
      'any_tasks',            EXISTS (SELECT 1 FROM maintenance_tasks)
    ),
    -- "good" / "total" per radar dimension; the share is computed in the app (same rules
    -- as before: active vessels, active/onboard crew, completed/closed jobs, certificates
    -- without expiry or not yet expired, NCs not open, compliant/completed items).
    'radar', jsonb_build_object(
      'vessels',     (SELECT jsonb_build_object('good', count(*) FILTER (WHERE status = 'active'), 'total', count(*)) FROM vessels),
      'crew',        (SELECT jsonb_build_object('good', count(*) FILTER (WHERE status IN ('active', 'onboard')), 'total', count(*)) FROM crew_members),
      'maintenance', (SELECT jsonb_build_object('good', count(*) FILTER (WHERE status IN ('completed', 'closed')), 'total', count(*)) FROM mmi_maintenance_jobs),
      'certs',       (SELECT jsonb_build_object('good', count(*) FILTER (WHERE expiry_date IS NULL OR expiry_date > now()), 'total', count(*)) FROM certificates),
      'ncs',         (SELECT jsonb_build_object('good', count(*) FILTER (WHERE coalesce(status, '') NOT IN ('open', 'in_progress')), 'total', count(*)) FROM non_conformities),
      'compliance',  (SELECT jsonb_build_object('good', count(*) FILTER (WHERE status IN ('compliant', 'completed')), 'total', count(*)) FROM compliance_items)
    ),
    -- Vessels with at least one record per dimension (tells "no open items" from "no data").
    'vessels_with_records', jsonb_build_object(
      'maintenance', (SELECT coalesce(jsonb_agg(DISTINCT vessel_id), '[]'::jsonb) FROM maintenance_tasks WHERE vessel_id IS NOT NULL),
      'ncs',         (SELECT coalesce(jsonb_agg(DISTINCT vessel_id), '[]'::jsonb) FROM non_conformities WHERE vessel_id IS NOT NULL),
      'audits',      (SELECT coalesce(jsonb_agg(DISTINCT vessel_id), '[]'::jsonb) FROM internal_audits WHERE vessel_id IS NOT NULL),
      'incidents',   (SELECT coalesce(jsonb_agg(DISTINCT vessel_id), '[]'::jsonb) FROM incidents WHERE vessel_id IS NOT NULL)
    )
  );
$$;

REVOKE ALL ON FUNCTION public.get_home_summary() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_home_summary() TO authenticated;

COMMENT ON FUNCTION public.get_home_summary() IS
  'Counts for the home widgets in one read. SECURITY INVOKER: row level security applies.';
