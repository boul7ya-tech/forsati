-- FORSSATI RLS & Migration Security Verification Tests (PostgreSQL / pgTAP / psql)
BEGIN;

-- 1. Verify RLS is enabled AND at least 1 explicit policy exists for EVERY table in public schema
DO $$
DECLARE
  rec RECORD;
BEGIN
  FOR rec IN
    SELECT c.relname AS table_name,
           c.relrowsecurity AS rls_enabled,
           (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policy_count
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r'
  LOOP
    IF NOT rec.rls_enabled THEN
      RAISE EXCEPTION 'SECURITY FAILURE: RLS is NOT enabled on public.%', rec.table_name;
    END IF;
    IF rec.policy_count = 0 THEN
      RAISE EXCEPTION 'SECURITY FAILURE: public.% has RLS enabled but 0 policies defined', rec.table_name;
    END IF;
  END LOOP;
END $$;

-- 2. Verify anonymous role cannot read private tables
SET LOCAL ROLE anon;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_profiles_blocked FROM public.profiles;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_resumes_blocked FROM public.resumes;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_applications_blocked FROM public.applications;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_user_roles_blocked FROM public.user_roles;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_audit_logs_blocked FROM public.audit_logs;
SELECT CASE WHEN count(*) = 0 THEN 'PASS' ELSE 'FAIL' END AS anon_payments_blocked FROM public.payments;
RESET ROLE;

-- 3. Verify SECURITY DEFINER role helper functions exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'forssati_has_role' AND prosecdef = true) THEN
    RAISE EXCEPTION 'forssati_has_role SECURITY DEFINER function missing';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_proc WHERE proname = 'forssati_is_staff' AND prosecdef = true) THEN
    RAISE EXCEPTION 'forssati_is_staff SECURITY DEFINER function missing';
  END IF;
END $$;

ROLLBACK;
