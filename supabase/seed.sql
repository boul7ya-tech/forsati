-- FORSSATI Safe Demo & Reference Seed Data (PostgreSQL / Supabase)
-- All showcase accounts, companies, jobs, training courses, and gigs are strictly marked [DEMO] and is_demo = true.
-- Safe and idempotent to run repeatedly.

-- 1. Moroccan Regions
INSERT INTO public.regions (id, code, name_ar, name_fr, name_en) VALUES
  ('10000000-0000-4000-8000-000000000001', 'MA-06', 'الدار البيضاء - سطات', 'Casablanca-Settat', 'Casablanca-Settat'),
  ('10000000-0000-4000-8000-000000000002', 'MA-04', 'الرباط - سلا - القنيطرة', 'Rabat-Salé-Kénitra', 'Rabat-Salé-Kénitra'),
  ('10000000-0000-4000-8000-000000000003', 'MA-01', 'طنجة - تطوان - الحسيمة', 'Tanger-Tétouan-Al Hoceïma', 'Tangier-Tetouan-Al Hoceima'),
  ('10000000-0000-4000-8000-000000000004', 'MA-07', 'مراكش - آسفي', 'Marrakech-Safi', 'Marrakesh-Safi'),
  ('10000000-0000-4000-8000-000000000005', 'MA-03', 'فاس - مكناس', 'Fès-Meknès', 'Fes-Meknes'),
  ('10000000-0000-4000-8000-000000000006', 'MA-09', 'سوس - ماسة', 'Souss-Massa', 'Souss-Massa'),
  ('10000000-0000-4000-8000-000000000007', 'MA-02', 'الشرق', 'Oriental', 'Oriental'),
  ('10000000-0000-4000-8000-000000000008', 'MA-11', 'العيون - الساقية الحمراء', 'Laâyoune-Sakia El Hamra', 'Laayoune-Sakia El Hamra')
ON CONFLICT (code) DO NOTHING;

-- 2. Moroccan Cities
INSERT INTO public.cities (id, region_id, name_ar, name_fr, name_en) VALUES
  ('20000000-0000-4000-8000-000000000001', '10000000-0000-4000-8000-000000000001', 'الدار البيضاء', 'Casablanca', 'Casablanca'),
  ('20000000-0000-4000-8000-000000000002', '10000000-0000-4000-8000-000000000001', 'المحمدية', 'Mohammédia', 'Mohammedia'),
  ('20000000-0000-4000-8000-000000000003', '10000000-0000-4000-8000-000000000002', 'الرباط', 'Rabat', 'Rabat'),
  ('20000000-0000-4000-8000-000000000004', '10000000-0000-4000-8000-000000000002', 'القنيطرة', 'Kénitra', 'Kenitra'),
  ('20000000-0000-4000-8000-000000000005', '10000000-0000-4000-8000-000000000003', 'طنجة', 'Tanger', 'Tangier'),
  ('20000000-0000-4000-8000-000000000006', '10000000-0000-4000-8000-000000000004', 'مراكش', 'Marrakech', 'Marrakesh'),
  ('20000000-0000-4000-8000-000000000007', '10000000-0000-4000-8000-000000000005', 'فاس', 'Fès', 'Fes'),
  ('20000000-0000-4000-8000-000000000008', '10000000-0000-4000-8000-000000000006', 'أكادير', 'Agadir', 'Agadir'),
  ('20000000-0000-4000-8000-000000000009', '10000000-0000-4000-8000-000000000007', 'وجدة', 'Oujda', 'Oujda'),
  ('20000000-0000-4000-8000-000000000010', '10000000-0000-4000-8000-000000000008', 'العيون', 'Laâyoune', 'Laayoune')
ON CONFLICT (region_id, name_en) DO NOTHING;

-- 3. Job Categories
INSERT INTO public.job_categories (id, slug, name_ar, name_fr, name_en) VALUES
  ('30000000-0000-4000-8000-000000000001', 'tech-digital', 'التكنولوجيا والرقمنة', 'Technologie & Digital', 'Tech & Digital'),
  ('30000000-0000-4000-8000-000000000002', 'engineering-industry', 'الهندسة والصناعة', 'Ingénierie & Industrie', 'Engineering & Industry'),
  ('30000000-0000-4000-8000-000000000003', 'finance-accounting', 'المالية والمحاسبة', 'Finance & Comptabilité', 'Finance & Accounting'),
  ('30000000-0000-4000-8000-000000000004', 'sales-marketing', 'التجارة والتسويق', 'Commerce & Marketing', 'Sales & Marketing'),
  ('30000000-0000-4000-8000-000000000005', 'logistics-transport', 'اللوجستيك والنقل', 'Logistique & Transport', 'Logistics & Transport'),
  ('30000000-0000-4000-8000-000000000006', 'hospitality-tourism', 'السياحة والفندقة', 'Hôtellerie & Tourisme', 'Hospitality & Tourism'),
  ('30000000-0000-4000-8000-000000000007', 'trades-services', 'الحرف والخدمات المهنية', 'Métiers & Services', 'Skilled Trades & Services'),
  ('30000000-0000-4000-8000-000000000008', 'health-education', 'الصحة والتعليم', 'Santé & Éducation', 'Health & Education')
ON CONFLICT (slug) DO NOTHING;

-- 4. Skills
INSERT INTO public.skills (id, slug, name_ar, name_fr, name_en) VALUES
  ('40000000-0000-4000-8000-000000000001', 'typescript', 'تايب سكريبت', 'TypeScript', 'TypeScript'),
  ('40000000-0000-4000-8000-000000000002', 'react', 'رياكت', 'React', 'React'),
  ('40000000-0000-4000-8000-000000000003', 'sql', 'قواعد البيانات SQL', 'SQL', 'SQL'),
  ('40000000-0000-4000-8000-000000000004', 'python', 'بايثون', 'Python', 'Python'),
  ('40000000-0000-4000-8000-000000000005', 'excel-bi', 'إكسل والتحليل المالي', 'Excel & BI', 'Excel & BI'),
  ('40000000-0000-4000-8000-000000000006', 'autocad', 'أوتوكاد والهندسة', 'AutoCAD', 'AutoCAD'),
  ('40000000-0000-4000-8000-000000000007', 'supply-chain', 'تدبير سلاسل الإمداد', 'Supply Chain', 'Supply Chain'),
  ('40000000-0000-4000-8000-000000000008', 'digital-marketing', 'التسويق الرقمي', 'Marketing Digital', 'Digital Marketing'),
  ('40000000-0000-4000-8000-000000000009', 'industrial-maintenance', 'الصيانة الصناعية', 'Maintenance Industrielle', 'Industrial Maintenance'),
  ('40000000-0000-4000-8000-000000000010', 'french-b2', 'اللغة الفرنسية المهنية', 'Français Professionnel', 'Business French')
ON CONFLICT (slug) DO NOTHING;

-- 5. Platform Settings & Translations
INSERT INTO public.platform_settings (key, value) VALUES
  ('ai_daily_limit_per_user', '20'),
  ('require_job_moderation', 'true'),
  ('require_company_verification_badge', 'true')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.translations (key, value_ar, value_fr, value_en) VALUES
  ('safety.banner', 'فرصتي مجانية تماماً للباحثين عن عمل — لا تدفع أبداً مقابل التقديم', 'FORSSATI est 100% gratuit pour les candidats — ne payez jamais pour postuler', 'FORSSATI is 100% free for job seekers — never pay to apply')
ON CONFLICT (key) DO NOTHING;

-- 6. Safe Demo Showcase Data (non-privileged accounts, clearly labeled [DEMO], no static admin credentials)
DO $$
DECLARE
  demo_cand_id UUID := '50000000-0000-4000-8000-000000000001';
  demo_emp1_id UUID := '50000000-0000-4000-8000-000000000002';
  demo_prov_id UUID := '50000000-0000-4000-8000-000000000003';
BEGIN
  -- Create auth.users stubs only if running with sufficient DB privilege (e.g. Supabase SQL Editor / CLI)
  INSERT INTO auth.users (id, instance_id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (demo_cand_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'candidate@demo.forssati.ma', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Salma Benali [Demo]","role":"candidate","locale":"ar"}', now(), now()),
    (demo_emp1_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'employer@demo.forssati.ma', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Karim Tazi [Demo]","role":"employer","locale":"fr"}', now(), now()),
    (demo_prov_id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'academy@demo.forssati.ma', '', now(), '{"provider":"email","providers":["email"]}', '{"full_name":"Institut Atlas [Demo]","role":"training_provider","locale":"ar"}', now(), now())
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.companies (id, owner_user_id, name, slug, sector, region_id, city_id, website, ice_number, rc_number, employee_count, description_ar, description_fr, description_en, verified, verification_status, is_demo)
  VALUES (
    '60000000-0000-4000-8000-000000000001',
    demo_emp1_id,
    'Maghreb Tech Solutions [Demo]',
    'maghreb-tech-demo',
    'Technologie & Digital',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    'https://example.com',
    '001528493000042',
    'RC-482910-CASA',
    '51-200',
    'شركة تجريبية متخصصة في الحلول الرقمية وهندسة البرمجيات بالدار البيضاء.',
    'Entreprise de démonstration spécialisée dans les solutions numériques à Casablanca.',
    'Demo technology and software engineering company based in Casablanca Finance City.',
    true,
    'verified',
    true
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.company_members (company_id, user_id, member_role)
  VALUES ('60000000-0000-4000-8000-000000000001', demo_emp1_id, 'owner')
  ON CONFLICT (company_id, user_id) DO NOTHING;

  INSERT INTO public.jobs (id, company_id, category_id, region_id, city_id, title_ar, title_fr, title_en, description_ar, description_fr, description_en, contract_type, sector_type, is_remote, experience_years_min, salary_min_mad, salary_max_mad, status, expires_at, is_demo)
  VALUES (
    '70000000-0000-4000-8000-000000000001',
    '60000000-0000-4000-8000-000000000001',
    '30000000-0000-4000-8000-000000000001',
    '10000000-0000-4000-8000-000000000001',
    '20000000-0000-4000-8000-000000000001',
    '[نموذج تجريبي] مطور برمجيات Full-Stack React & TypeScript',
    '[Démo] Développeur Full-Stack React & TypeScript',
    '[Demo] Full-Stack Engineer (React & TypeScript)',
    'نبحث عن مطور(ة) ويب للمساهمة في بناء منصات رقمية عالية الجودة. لا يُطلب من المترشح أي رسوم إطلاقاً.',
    'Nous recherchons un(e) développeur(se) Full-Stack pour concevoir des plateformes web évolutives à Casablanca.',
    'Join our Casablanca engineering team building accessible web platforms. Candidates never pay application fees.',
    'full_time',
    'private',
    true,
    2,
    12000,
    18000,
    'published',
    '2027-06-30',
    true
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.training_providers (id, owner_user_id, name, city_id, description, verified, is_demo)
  VALUES (
    '80000000-0000-4000-8000-000000000001',
    demo_prov_id,
    'Institut Atlas Compétences [Demo]',
    '20000000-0000-4000-8000-000000000003',
    'مركز تكوين مهني معتمد يقدم دورات تطبيقية في الرقمنة واللغات والمهن التقنية.',
    true,
    true
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.training_courses (id, provider_id, category, city_id, delivery_mode, title_ar, title_fr, title_en, description_ar, description_fr, description_en, is_free, price_mad, duration_weeks, issues_certificate, status, is_demo)
  VALUES (
    '90000000-0000-4000-8000-000000000001',
    '80000000-0000-4000-8000-000000000001',
    'Tech & Digital',
    '20000000-0000-4000-8000-000000000003',
    'online',
    '[نموذج تجريبي] تطوير الويب الحديث باستخدام React وSQL',
    '[Démo] Développement Web Moderne avec React & SQL',
    '[Demo] Modern Web Engineering with React & SQL',
    'دورة مجانية تطبيقية لبناء تطبيقات ويب كاملة مع شهادة من مركز معتمد.',
    'Formation gratuite pratique pour concevoir des applications web complètes avec certificat vérifié.',
    'Hands-on free bootcamp covering React, TypeScript, and SQL with verified provider certificate.',
    true,
    0,
    6,
    true,
    'published',
    true
  ) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.gig_tasks (id, poster_id, category, city_id, title_ar, title_fr, title_en, description_ar, description_fr, description_en, budget_mad, duration_label, status, is_demo)
  VALUES (
    'a0000000-0000-4000-8000-000000000001',
    demo_emp1_id,
    'Design & Digital',
    '20000000-0000-4000-8000-000000000001',
    '[نموذج تجريبي] تعريب وتنسيق ملف تعريفي لشركة ناشئة',
    '[Démo] Traduction AR/FR et mise en page d’un dossier entreprise',
    '[Demo] Bilingual AR/FR Company Profile Layout',
    'مهمة مستقلة قصيرة لإعداد وترجمة ملف تعريفي من 10 صفحات باللغتين العربية والفرنسية.',
    'Mission freelance courte pour traduire et mettre en page une plaquette de 10 pages AR/FR.',
    'Short-term freelance mission to translate and format a 10-page AR/FR company brochure.',
    2500,
    '5 days',
    'open',
    true
  ) ON CONFLICT (id) DO NOTHING;
EXCEPTION WHEN insufficient_privilege THEN
  RAISE NOTICE 'Skipped auth.users demo stub seeding due to insufficient privilege; reference geographies & taxonomies seeded.';
END $$;
