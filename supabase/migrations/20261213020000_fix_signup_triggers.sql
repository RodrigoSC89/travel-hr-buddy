-- Fix: new-user signup aborts inside auth.users triggers.
--
-- 1. handle_new_user_role() inserts 'user'::user_role, but the user_role enum has no
--    'user' label (none of the migrations adds it, and the generated types do not list
--    it), so every INSERT into auth.users raises and the signup fails. handle_new_user()
--    already assigns 'employee'; a second, different role would also violate
--    UNIQUE(user_id) on user_roles. The function now assigns the same default role,
--    and only when the user has none.
-- 2. Two triggers call handle_new_user_role(); keep one.
-- 3. create_default_user_settings() runs as the auth role without SECURITY DEFINER or a
--    search_path, so it cannot see or write public.user_settings.
--
-- Idempotent: safe to run on a database where any of these were already fixed.

CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  SELECT NEW.id, 'employee'::public.user_role
  WHERE NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = NEW.id);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created_assign_role ON auth.users;

DO $$
BEGIN
  IF to_regprocedure('public.create_default_user_settings()') IS NOT NULL THEN
    ALTER FUNCTION public.create_default_user_settings() SECURITY DEFINER;
    ALTER FUNCTION public.create_default_user_settings() SET search_path = public;
  END IF;
END;
$$;
