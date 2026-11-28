-- FORSSATI Triggers, Auth Signup Guard, Verification Guard & Storage Policies
-- Version: 0003_storage_and_functions.sql

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_candidate_profiles_updated_at ON public.candidate_profiles;
CREATE TRIGGER trg_candidate_profiles_updated_at BEFORE UPDATE ON public.candidate_profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_companies_updated_at ON public.companies;
CREATE TRIGGER trg_companies_updated_at BEFORE UPDATE ON public.companies FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_jobs_updated_at ON public.jobs;
CREATE TRIGGER trg_jobs_updated_at BEFORE UPDATE ON public.jobs FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_applications_updated_at ON public.applications;
CREATE TRIGGER trg_applications_updated_at BEFORE UPDATE ON public.applications FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_courses_updated_at ON public.training_courses;
CREATE TRIGGER trg_courses_updated_at BEFORE UPDATE ON public.training_courses FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_gigs_updated_at ON public.gig_tasks;
CREATE TRIGGER trg_gigs_updated_at BEFORE UPDATE ON public.gig_tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_tickets_updated_at ON public.support_tickets;
CREATE TRIGGER trg_tickets_updated_at BEFORE UPDATE ON public.support_tickets FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent company owners from self-verifying via REST/PostgREST updates
CREATE OR REPLACE FUNCTION public.guard_company_verification()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.forssati_is_staff() THEN
    NEW.verified := OLD.verified;
    NEW.verification_status := OLD.verification_status;
    NEW.is_demo := OLD.is_demo;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_company_verification ON public.companies;
CREATE TRIGGER trg_guard_company_verification
  BEFORE UPDATE ON public.companies
  FOR EACH ROW EXECUTE FUNCTION public.guard_company_verification();

-- Provision profile and safe non-privileged role upon Supabase Auth signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  requested_role TEXT;
  safe_role TEXT;
  safe_locale TEXT;
BEGIN
  requested_role := COALESCE(NEW.raw_user_meta_data->>'role', 'candidate');
  IF requested_role IN ('candidate', 'employer', 'training_provider') THEN
    safe_role := requested_role;
  ELSE
    safe_role := 'candidate';
  END IF;

  safe_locale := COALESCE(NEW.raw_user_meta_data->>'locale', 'ar');
  IF safe_locale NOT IN ('ar', 'fr', 'en') THEN
    safe_locale := 'ar';
  END IF;

  INSERT INTO public.profiles (id, email, full_name, locale, email_verified)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NULLIF(trim(NEW.raw_user_meta_data->>'full_name'), ''), split_part(NEW.email, '@', 1)),
    safe_locale,
    (NEW.email_confirmed_at IS NOT NULL)
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, safe_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  IF safe_role = 'candidate' THEN
    INSERT INTO public.candidate_profiles (user_id) VALUES (NEW.id) ON CONFLICT (user_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Supabase Storage Buckets & Policies
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('private-resumes', 'private-resumes', false, 5242880, ARRAY['application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document']),
  ('public-assets', 'public-assets', true, 2097152, ARRAY['image/png', 'image/jpeg', 'image/webp'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "private_resumes_owner_upload" ON storage.objects;
CREATE POLICY "private_resumes_owner_upload" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'private-resumes' AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "private_resumes_owner_or_staff_read" ON storage.objects;
CREATE POLICY "private_resumes_owner_or_staff_read" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'private-resumes'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.forssati_is_staff()
      OR EXISTS (
        SELECT 1
        FROM public.resumes r
        JOIN public.applications a ON a.resume_id = r.id
        JOIN public.jobs j ON j.id = a.job_id
        JOIN public.company_members cm ON cm.company_id = j.company_id
        WHERE r.storage_path = name AND cm.user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "private_resumes_owner_delete" ON storage.objects;
CREATE POLICY "private_resumes_owner_delete" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'private-resumes' AND (storage.foldername(name))[1] = auth.uid()::text);
