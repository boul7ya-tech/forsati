-- FORSSATI (فرصتي) Initial Core Schema & RLS Migration
-- Version: 00000000000000_init_schema.sql
-- Defines core identity, RBAC roles, geography/taxonomy, companies, jobs,
-- and applications tables along with least-privilege RLS policies.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==========================================
-- 1. Core Geography & Job Taxonomies
-- ==========================================
CREATE TABLE IF NOT EXISTS public.regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.cities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  region_id UUID NOT NULL REFERENCES public.regions(id) ON DELETE CASCADE,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL,
  UNIQUE (region_id, name_en)
);

CREATE TABLE IF NOT EXISTS public.job_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name_ar TEXT NOT NULL,
  name_fr TEXT NOT NULL,
  name_en TEXT NOT NULL
);

-- ==========================================
-- 2. Profiles & RBAC Roles
-- ==========================================
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  locale TEXT NOT NULL DEFAULT 'ar' CHECK (locale IN ('ar', 'fr', 'en')),
  email_verified BOOLEAN NOT NULL DEFAULT false,
  mfa_enabled BOOLEAN NOT NULL DEFAULT false,
  is_active BOOLEAN NOT NULL DEFAULT true,
  deletion_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.roles (
  name TEXT PRIMARY KEY CHECK (
    name IN (
      'visitor', 'candidate', 'employer', 'recruiter',
      'training_provider', 'moderator', 'support_agent',
      'content_manager', 'analyst', 'admin', 'super_admin'
    )
  ),
  description TEXT NOT NULL DEFAULT '',
  is_privileged BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.user_roles (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (
    role IN (
      'visitor', 'candidate', 'employer', 'recruiter',
      'training_provider', 'moderator', 'support_agent',
      'content_manager', 'analyst', 'admin', 'super_admin'
    )
  ),
  assigned_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role)
);

-- ==========================================
-- 3. Companies & Membership
-- ==========================================
CREATE TABLE IF NOT EXISTS public.companies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  sector TEXT NOT NULL,
  region_id UUID NOT NULL REFERENCES public.regions(id),
  city_id UUID NOT NULL REFERENCES public.cities(id),
  website TEXT,
  ice_number TEXT,
  rc_number TEXT,
  employee_count TEXT,
  description_ar TEXT NOT NULL DEFAULT '',
  description_fr TEXT NOT NULL DEFAULT '',
  description_en TEXT NOT NULL DEFAULT '',
  verified BOOLEAN NOT NULL DEFAULT false,
  verification_status TEXT NOT NULL DEFAULT 'unverified' CHECK (
    verification_status IN ('unverified', 'pending', 'verified', 'rejected')
  ),
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.company_members (
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  member_role TEXT NOT NULL DEFAULT 'owner' CHECK (member_role IN ('owner', 'recruiter', 'viewer')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (company_id, user_id)
);

-- ==========================================
-- 4. Jobs, Skills, Saved Jobs & Applications
-- ==========================================
CREATE TABLE IF NOT EXISTS public.jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id UUID NOT NULL REFERENCES public.companies(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES public.job_categories(id),
  region_id UUID NOT NULL REFERENCES public.regions(id),
  city_id UUID NOT NULL REFERENCES public.cities(id),
  title_ar TEXT NOT NULL,
  title_fr TEXT NOT NULL,
  title_en TEXT NOT NULL,
  description_ar TEXT NOT NULL,
  description_fr TEXT NOT NULL,
  description_en TEXT NOT NULL,
  contract_type TEXT NOT NULL CHECK (
    contract_type IN ('full_time', 'part_time', 'temporary', 'seasonal', 'internship', 'remote', 'public_sector')
  ),
  sector_type TEXT NOT NULL DEFAULT 'private' CHECK (sector_type IN ('private', 'public')),
  is_remote BOOLEAN NOT NULL DEFAULT false,
  experience_years_min INTEGER NOT NULL DEFAULT 0 CHECK (experience_years_min >= 0),
  salary_min_mad INTEGER CHECK (salary_min_mad IS NULL OR salary_min_mad >= 0),
  salary_max_mad INTEGER CHECK (
    salary_max_mad IS NULL OR (salary_max_mad >= 0 AND (salary_min_mad IS NULL OR salary_max_mad >= salary_min_mad))
  ),
  status TEXT NOT NULL DEFAULT 'pending_moderation' CHECK (
    status IN ('pending_moderation', 'published', 'rejected', 'expired', 'archived')
  ),
  expires_at DATE NOT NULL,
  is_demo BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.job_skills (
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  PRIMARY KEY (job_id, skill_id)
);

CREATE TABLE IF NOT EXISTS public.saved_jobs (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  job_id UUID NOT NULL REFERENCES public.jobs(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, job_id)
);

-- ==========================================
-- 5. Core Indexes
-- ==========================================
CREATE INDEX IF NOT EXISTS idx_pg_cities_region ON public.cities(region_id);
CREATE INDEX IF NOT EXISTS idx_pg_companies_verified_city ON public.companies(verified, city_id);
CREATE INDEX IF NOT EXISTS idx_pg_jobs_status_city ON public.jobs(status, city_id);
CREATE INDEX IF NOT EXISTS idx_pg_jobs_company_status ON public.jobs(company_id, status);
CREATE INDEX IF NOT EXISTS idx_pg_jobs_category_status ON public.jobs(category_id, status);
CREATE INDEX IF NOT EXISTS idx_pg_jobs_expires_at ON public.jobs(expires_at);

-- ==========================================
-- 6. SECURITY DEFINER Role Helper Functions
-- ==========================================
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
-- 7. Enable RLS on All Core Tables
-- ==========================================
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.company_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.saved_jobs ENABLE ROW LEVEL SECURITY;

-- ==========================================
-- 8. Row Level Security Policies
-- ==========================================
DROP POLICY IF EXISTS "regions_public_read" ON public.regions;
CREATE POLICY "regions_public_read" ON public.regions FOR SELECT USING (true);
DROP POLICY IF EXISTS "regions_admin_write" ON public.regions;
CREATE POLICY "regions_admin_write" ON public.regions
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "cities_public_read" ON public.cities;
CREATE POLICY "cities_public_read" ON public.cities FOR SELECT USING (true);
DROP POLICY IF EXISTS "cities_admin_write" ON public.cities;
CREATE POLICY "cities_admin_write" ON public.cities
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "categories_public_read" ON public.job_categories;
CREATE POLICY "categories_public_read" ON public.job_categories FOR SELECT USING (true);
DROP POLICY IF EXISTS "categories_admin_write" ON public.job_categories;
CREATE POLICY "categories_admin_write" ON public.job_categories
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

DROP POLICY IF EXISTS "skills_public_read" ON public.skills;
CREATE POLICY "skills_public_read" ON public.skills FOR SELECT USING (true);
DROP POLICY IF EXISTS "skills_admin_write" ON public.skills;
CREATE POLICY "skills_admin_write" ON public.skills
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

-- Profiles: users read/update only their own profile; staff/admins have oversight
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

-- Roles catalog: readable by authenticated users, writable only by admins
DROP POLICY IF EXISTS "roles_catalog_read" ON public.roles;
CREATE POLICY "roles_catalog_read" ON public.roles
  FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "roles_catalog_admin_write" ON public.roles;
CREATE POLICY "roles_catalog_admin_write" ON public.roles
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

-- User roles: users can read their own roles; only admins can assign/revoke roles
DROP POLICY IF EXISTS "roles_select_self_or_admin" ON public.user_roles;
CREATE POLICY "roles_select_self_or_admin" ON public.user_roles
  FOR SELECT USING (user_id = auth.uid() OR public.forssati_is_admin());
DROP POLICY IF EXISTS "roles_write_admin_only" ON public.user_roles;
CREATE POLICY "roles_write_admin_only" ON public.user_roles
  FOR ALL USING (public.forssati_is_admin()) WITH CHECK (public.forssati_is_admin());

-- Companies & members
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

-- Jobs, job skills & saved jobs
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

-- Seed role catalog reference rows safely
INSERT INTO public.roles (name, description, is_privileged)
VALUES
  ('visitor', 'Unauthenticated or browse-only visitor', false),
  ('candidate', 'Job seeker, student, graduate, or freelancer', false),
  ('employer', 'Company owner or hiring organization', false),
  ('recruiter', 'Authorized company recruiter', false),
  ('training_provider', 'Academy or workshop provider', false),
  ('moderator', 'Trust and safety content moderator', true),
  ('support_agent', 'User support specialist', true),
  ('content_manager', 'Localization and editorial manager', true),
  ('analyst', 'Platform analytics viewer', true),
  ('admin', 'Platform administrator', true),
  ('super_admin', 'Super administrator with full governance access', true)
ON CONFLICT (name) DO NOTHING;
