-- FORSSATI Complete Row Level Security (RLS) Policies
-- Every exposed table in public schema has RLS enabled and explicit least-privilege policies.

CREATE OR REPLACE FUNCTION public.forssati_has_role(target_role TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role = target_role
  );
$$;

CREATE OR REPLACE FUNCTION public.forssati_is_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin', 'moderator')
  );
$$;

CREATE OR REPLACE FUNCTION public.forssati_is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$;

-- ==========================================
-- Enable RLS on EVERY exposed table
-- ==========================================
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.translations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.candidate_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.resumes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.application_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_providers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.training_enrollments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gig_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gig_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gig_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.contact_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 1. Public Taxonomies & Translations
-- ==========================================
DROP POLICY IF EXISTS "regions_public_read" ON public.regions;
CREATE POLICY "regions_public_read" ON public.regions FOR SELECT USING (true);
DROP POLICY IF EXISTS "regions_admin_write" ON public.regions;
CREATE POLICY "regions_admin_write" ON public.regions FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "cities_public_read" ON public.cities;
CREATE POLICY "cities_public_read" ON public.cities FOR SELECT USING (true);
DROP POLICY IF EXISTS "cities_admin_write" ON public.cities;
CREATE POLICY "cities_admin_write" ON public.cities FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "categories_public_read" ON public.job_categories;
CREATE POLICY "categories_public_read" ON public.job_categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "categories_admin_write" ON public.job_categories;
CREATE POLICY "categories_admin_write" ON public.job_categories FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "skills_public_read" ON public.skills;
CREATE POLICY "skills_public_read" ON public.skills FOR SELECT USING (true);
DROP POLICY IF EXISTS "skills_admin_write" ON public.skills;
CREATE POLICY "skills_admin_write" ON public.skills FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "translations_public_read" ON public.translations;
CREATE POLICY "translations_public_read" ON public.translations FOR SELECT USING (true);
DROP POLICY IF EXISTS "translations_staff_write" ON public.translations;
CREATE POLICY "translations_staff_write" ON public.translations
  FOR ALL USING (public.forssati_is_admin() OR public.forssati_has_role('content_manager'))
  WITH CHECK (public.forssati_is_admin() OR public.forssati_has_role('content_manager'));

-- ==========================================
-- 2. Profiles & User Roles
-- ==========================================
DROP POLICY IF EXISTS "profiles_select_self_or_staff" ON public.profiles;
CREATE POLICY "profiles_select_self_or_staff" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.forssati_is_staff());
DROP POLICY IF EXISTS "profiles_insert_self" ON public.profiles;
CREATE POLICY "profiles_insert_self" ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());
DROP POLICY IF EXISTS "profiles_update_self_or_admin" ON public.profiles;
CREATE POLICY "profiles_update_self_or_admin" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.forssati_is_admin())
  WITH CHECK (id = auth.uid() OR public.forssati_is_admin());

DROP POLICY IF EXISTS "roles_select_self_or_admin" ON public.user_roles;
CREATE POLICY "roles_select_self_or_admin" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.forssati_is_admin());
DROP POLICY IF EXISTS "roles_write_admin_only" ON public.user_roles;
CREATE POLICY "roles_write_admin_only" ON public.user_roles
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

-- ==========================================
-- 3. Candidate Profiles, Skills, Education, Experiences & Private Resumes
-- ==========================================
CREATE POLICY "cand_profile_select" ON public.candidate_profiles
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR (visibility_mode = 'public' AND (public.forssati_has_role('employer') OR public.forssati_has_role('recruiter')))
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.candidate_id = candidate_profiles.user_id AND cm.user_id = auth.uid()
    )
  );
CREATE POLICY "cand_profile_write_self" ON public.candidate_profiles
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "cand_skills_select" ON public.candidate_skills
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.candidate_profiles cp
      WHERE cp.user_id = candidate_skills.user_id AND cp.visibility_mode = 'public'
        AND (public.forssati_has_role('employer') OR public.forssati_has_role('recruiter'))
    )
  );
CREATE POLICY "cand_skills_write_self" ON public.candidate_skills
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "education_select_authorized" ON public.education
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.candidate_id = education.user_id AND cm.user_id = auth.uid()
    )
  );
CREATE POLICY "education_write_self" ON public.education
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "experiences_select_authorized" ON public.experiences
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.candidate_id = experiences.user_id AND cm.user_id = auth.uid()
    )
  );
CREATE POLICY "experiences_write_self" ON public.experiences
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "resumes_select_authorized" ON public.resumes
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.resume_id = resumes.id AND cm.user_id = auth.uid()
    )
  );
CREATE POLICY "resumes_write_self" ON public.resumes
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- ==========================================
-- 4. Companies, Members & Verification
-- ==========================================
DROP POLICY IF EXISTS "companies_public_read" ON public.companies;
CREATE POLICY "companies_public_read" ON public.companies FOR SELECT USING (true);
DROP POLICY IF EXISTS "companies_owner_insert" ON public.companies;
CREATE POLICY "companies_owner_insert" ON public.companies
  FOR INSERT WITH CHECK (owner_user_id = auth.uid() AND verified = false AND verification_status = 'unverified' AND is_demo = false);
DROP POLICY IF EXISTS "companies_owner_or_staff_update" ON public.companies;
CREATE POLICY "companies_owner_or_staff_update" ON public.companies
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = id AND cm.user_id = auth.uid())
    OR public.forssati_is_staff()
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = id AND cm.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "company_members_select" ON public.company_members;
CREATE POLICY "company_members_select" ON public.company_members
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.company_members cm2 WHERE cm2.company_id = company_members.company_id AND cm2.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "company_members_write_owner_or_admin" ON public.company_members;
CREATE POLICY "company_members_write_owner_or_admin" ON public.company_members
  FOR ALL USING (
    public.forssati_is_admin()
    OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_members.company_id AND c.owner_user_id = auth.uid())
  )
  WITH CHECK (
    public.forssati_is_admin()
    OR EXISTS (SELECT 1 FROM public.companies c WHERE c.id = company_members.company_id AND c.owner_user_id = auth.uid())
  );

DROP POLICY IF EXISTS "company_verifications_select" ON public.company_verifications;
CREATE POLICY "company_verifications_select" ON public.company_verifications
  FOR SELECT USING (
    public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = company_verifications.company_id AND cm.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "company_verifications_insert_member" ON public.company_verifications;
CREATE POLICY "company_verifications_insert_member" ON public.company_verifications
  FOR INSERT WITH CHECK (
    submitted_by = auth.uid()
    AND status = 'pending'
    AND EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = company_verifications.company_id AND cm.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "company_verifications_update_staff" ON public.company_verifications;
CREATE POLICY "company_verifications_update_staff" ON public.company_verifications
  FOR UPDATE USING (public.forssati_is_staff()) WITH CHECK (public.forssati_is_staff());

-- ==========================================
-- 5. Jobs, Skills, Saved Jobs, Applications & Interviews
-- ==========================================
DROP POLICY IF EXISTS "jobs_select_policy" ON public.jobs;
CREATE POLICY "jobs_select_policy" ON public.jobs
  FOR SELECT USING (
    status = 'published'
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = jobs.company_id AND cm.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "jobs_company_insert" ON public.jobs;
CREATE POLICY "jobs_company_insert" ON public.jobs
  FOR INSERT WITH CHECK (
    (status = 'pending_moderation' OR public.forssati_is_staff())
    AND is_demo = false
    AND EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = jobs.company_id AND cm.user_id = auth.uid())
  );
DROP POLICY IF EXISTS "jobs_company_or_staff_update" ON public.jobs;
CREATE POLICY "jobs_company_or_staff_update" ON public.jobs
  FOR UPDATE USING (
    public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = jobs.company_id AND cm.user_id = auth.uid())
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR (
      status IN ('pending_moderation', 'archived')
      AND EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = jobs.company_id AND cm.user_id = auth.uid())
    )
  );

DROP POLICY IF EXISTS "job_skills_select" ON public.job_skills;
CREATE POLICY "job_skills_select" ON public.job_skills
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM public.jobs j WHERE j.id = job_skills.job_id AND (
        j.status = 'published' OR public.forssati_is_staff()
        OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = j.company_id AND cm.user_id = auth.uid())
      )
    )
  );
DROP POLICY IF EXISTS "job_skills_company_write" ON public.job_skills;
CREATE POLICY "job_skills_company_write" ON public.job_skills
  FOR ALL USING (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE j.id = job_skills.job_id AND cm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE j.id = job_skills.job_id AND cm.user_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS "saved_jobs_owner" ON public.saved_jobs;
CREATE POLICY "saved_jobs_owner" ON public.saved_jobs
  FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "applications_select_policy" ON public.applications
  FOR SELECT USING (
    candidate_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE j.id = applications.job_id AND cm.user_id = auth.uid()
    )
  );
CREATE POLICY "applications_insert_candidate" ON public.applications
  FOR INSERT WITH CHECK (candidate_id = auth.uid() AND status = 'submitted');
CREATE POLICY "applications_update_participants" ON public.applications
  FOR UPDATE USING (
    candidate_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE j.id = applications.job_id AND cm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR (candidate_id = auth.uid() AND status = 'withdrawn')
    OR EXISTS (
      SELECT 1 FROM public.jobs j
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE j.id = applications.job_id AND cm.user_id = auth.uid()
    )
  );

CREATE POLICY "app_events_select" ON public.application_events
  FOR SELECT USING (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      LEFT JOIN public.jobs j ON j.id = a.job_id
      LEFT JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.id = application_events.application_id
        AND (a.candidate_id = auth.uid() OR cm.user_id = auth.uid())
    )
  );
CREATE POLICY "app_events_insert" ON public.application_events
  FOR INSERT WITH CHECK (actor_user_id = auth.uid());

CREATE POLICY "interviews_select" ON public.interviews
  FOR SELECT USING (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      LEFT JOIN public.jobs j ON j.id = a.job_id
      LEFT JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.id = interviews.application_id
        AND (a.candidate_id = auth.uid() OR cm.user_id = auth.uid())
    )
  );
CREATE POLICY "interviews_employer_write" ON public.interviews
  FOR ALL USING (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.id = interviews.application_id AND cm.user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.applications a
      JOIN public.jobs j ON j.id = a.job_id
      JOIN public.company_members cm ON cm.company_id = j.company_id
      WHERE a.id = interviews.application_id AND cm.user_id = auth.uid()
    )
  );

-- ==========================================
-- 6. FORSSATI Academy & Certificates
-- ==========================================
CREATE POLICY "providers_public_read" ON public.training_providers FOR SELECT USING (true);
CREATE POLICY "providers_owner_insert" ON public.training_providers
  FOR INSERT WITH CHECK (owner_user_id = auth.uid() AND verified = false AND is_demo = false);
CREATE POLICY "providers_owner_or_staff_update" ON public.training_providers
  FOR UPDATE USING (owner_user_id = auth.uid() OR public.forssati_is_staff())
  WITH CHECK (public.forssati_is_staff() OR (owner_user_id = auth.uid() AND verified = false));

CREATE POLICY "courses_select" ON public.training_courses
  FOR SELECT USING (
    status = 'published'
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.training_providers tp WHERE tp.id = training_courses.provider_id AND tp.owner_user_id = auth.uid())
  );
CREATE POLICY "courses_provider_write" ON public.training_courses
  FOR ALL USING (
    public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.training_providers tp WHERE tp.id = training_courses.provider_id AND tp.owner_user_id = auth.uid())
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR (
      is_demo = false
      AND EXISTS (SELECT 1 FROM public.training_providers tp WHERE tp.id = training_courses.provider_id AND tp.owner_user_id = auth.uid())
    )
  );

CREATE POLICY "enrollments_select" ON public.training_enrollments
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.training_courses tc
      JOIN public.training_providers tp ON tp.id = tc.provider_id
      WHERE tc.id = training_enrollments.course_id AND tp.owner_user_id = auth.uid()
    )
  );
CREATE POLICY "enrollments_insert_self" ON public.training_enrollments
  FOR INSERT WITH CHECK (user_id = auth.uid() AND status = 'requested' AND certificate_code IS NULL);
CREATE POLICY "enrollments_update_provider_or_staff" ON public.training_enrollments
  FOR UPDATE USING (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.training_courses tc
      JOIN public.training_providers tp ON tp.id = tc.provider_id
      WHERE tc.id = training_enrollments.course_id AND tp.owner_user_id = auth.uid()
    )
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.training_courses tc
      JOIN public.training_providers tp ON tp.id = tc.provider_id
      WHERE tc.id = training_enrollments.course_id AND tp.owner_user_id = auth.uid()
    )
  );

CREATE POLICY "certificates_select" ON public.certificates
  FOR SELECT USING (
    user_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.training_providers tp WHERE tp.id = certificates.provider_id AND tp.owner_user_id = auth.uid())
  );
CREATE POLICY "certificates_insert_verified_provider_or_staff" ON public.certificates
  FOR INSERT WITH CHECK (
    public.forssati_is_staff()
    OR EXISTS (
      SELECT 1 FROM public.training_providers tp
      WHERE tp.id = certificates.provider_id AND tp.owner_user_id = auth.uid() AND tp.verified = true
    )
  );

-- ==========================================
-- 7. FORSSATI Gig
-- ==========================================
CREATE POLICY "gigs_select" ON public.gig_tasks
  FOR SELECT USING (status IN ('open', 'in_progress', 'completed') OR poster_id = auth.uid() OR public.forssati_is_staff());
CREATE POLICY "gigs_insert_auth" ON public.gig_tasks
  FOR INSERT WITH CHECK (poster_id = auth.uid() AND is_demo = false);
CREATE POLICY "gigs_update_poster_or_staff" ON public.gig_tasks
  FOR UPDATE USING (poster_id = auth.uid() OR public.forssati_is_staff())
  WITH CHECK (poster_id = auth.uid() OR public.forssati_is_staff());

CREATE POLICY "gig_apps_select" ON public.gig_applications
  FOR SELECT USING (
    applicant_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.gig_tasks gt WHERE gt.id = gig_applications.task_id AND gt.poster_id = auth.uid())
  );
CREATE POLICY "gig_apps_insert_self" ON public.gig_applications
  FOR INSERT WITH CHECK (applicant_id = auth.uid() AND status = 'pending');
CREATE POLICY "gig_apps_update_participants" ON public.gig_applications
  FOR UPDATE USING (
    applicant_id = auth.uid()
    OR public.forssati_is_staff()
    OR EXISTS (SELECT 1 FROM public.gig_tasks gt WHERE gt.id = gig_applications.task_id AND gt.poster_id = auth.uid())
  )
  WITH CHECK (
    public.forssati_is_staff()
    OR (applicant_id = auth.uid() AND status = 'withdrawn')
    OR EXISTS (SELECT 1 FROM public.gig_tasks gt WHERE gt.id = gig_applications.task_id AND gt.poster_id = auth.uid())
  );

CREATE POLICY "gig_reviews_public_read" ON public.gig_reviews FOR SELECT USING (true);
CREATE POLICY "gig_reviews_insert_auth" ON public.gig_reviews
  FOR INSERT WITH CHECK (reviewer_id = auth.uid());

-- ==========================================
-- 8. Reports, Support, Contact, Notifications, Billing, AI, Audit & Settings
-- ==========================================
CREATE POLICY "reports_select_staff_or_reporter" ON public.reports
  FOR SELECT USING (reporter_user_id = auth.uid() OR public.forssati_is_staff());
CREATE POLICY "reports_insert_auth" ON public.reports
  FOR INSERT WITH CHECK (reporter_user_id = auth.uid() AND status = 'open');
CREATE POLICY "reports_update_staff" ON public.reports
  FOR UPDATE USING (public.forssati_is_staff()) WITH CHECK (public.forssati_is_staff());

CREATE POLICY "tickets_select" ON public.support_tickets
  FOR SELECT USING (user_id = auth.uid() OR public.forssati_is_staff() OR public.forssati_has_role('support_agent'));
CREATE POLICY "tickets_insert_auth" ON public.support_tickets
  FOR INSERT WITH CHECK (user_id IS NULL OR user_id = auth.uid());
CREATE POLICY "tickets_update_support" ON public.support_tickets
  FOR UPDATE USING (public.forssati_is_staff() OR public.forssati_has_role('support_agent'))
  WITH CHECK (public.forssati_is_staff() OR public.forssati_has_role('support_agent'));

CREATE POLICY "contact_messages_insert_public" ON public.contact_messages FOR INSERT WITH CHECK (true);
CREATE POLICY "contact_messages_staff_read" ON public.contact_messages
  FOR SELECT USING (public.forssati_is_staff() OR public.forssati_has_role('support_agent'));

CREATE POLICY "notifications_self" ON public.notifications
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "notifications_self_update" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

CREATE POLICY "subscriptions_select_company_or_admin" ON public.subscriptions
  FOR SELECT USING (
    public.forssati_is_admin()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = subscriptions.company_id AND cm.user_id = auth.uid())
  );
CREATE POLICY "subscriptions_admin_write" ON public.subscriptions
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

CREATE POLICY "payments_select_company_or_admin" ON public.payments
  FOR SELECT USING (
    public.forssati_is_admin()
    OR EXISTS (SELECT 1 FROM public.company_members cm WHERE cm.company_id = payments.company_id AND cm.user_id = auth.uid())
  );
CREATE POLICY "payments_admin_write" ON public.payments
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

CREATE POLICY "ai_usage_select_self_or_staff" ON public.ai_usage
  FOR SELECT USING (user_id = auth.uid() OR public.forssati_is_staff() OR public.forssati_has_role('analyst'));

CREATE POLICY "audit_logs_staff_only" ON public.audit_logs
  FOR SELECT USING (public.forssati_is_staff());

CREATE POLICY "platform_settings_public_read" ON public.platform_settings FOR SELECT USING (true);
CREATE POLICY "platform_settings_admin_write" ON public.platform_settings
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());
