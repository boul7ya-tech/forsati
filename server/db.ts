import fs from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import { hashPassword } from './security';

let dbInstance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (dbInstance) return dbInstance;

  const dataDir = path.resolve(process.cwd(), 'data');
  fs.mkdirSync(dataDir, { recursive: true });
  const dbPath = path.join(dataDir, 'forssati.db');

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  initSchema(db);
  seedDemoData(db);

  dbInstance = db;
  return db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS regions (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      name_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cities (
      id TEXT PRIMARY KEY,
      region_id TEXT NOT NULL REFERENCES regions(id) ON DELETE CASCADE,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      name_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS job_categories (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      name_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS skills (
      id TEXT PRIMARY KEY,
      slug TEXT NOT NULL UNIQUE,
      name_ar TEXT NOT NULL,
      name_fr TEXT NOT NULL,
      name_en TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      locale TEXT NOT NULL DEFAULT 'ar',
      email_verified INTEGER NOT NULL DEFAULT 0,
      mfa_enabled INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      deletion_requested_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS user_roles (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      role TEXT NOT NULL,
      assigned_by TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, role)
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS email_verification_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT
    );

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT
    );

    CREATE TABLE IF NOT EXISTS candidate_profiles (
      user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
      headline TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      region_id TEXT REFERENCES regions(id),
      city_id TEXT REFERENCES cities(id),
      years_experience INTEGER NOT NULL DEFAULT 0,
      preferred_contract TEXT NOT NULL DEFAULT '',
      open_to_remote INTEGER NOT NULL DEFAULT 1,
      languages_json TEXT NOT NULL DEFAULT '["Arabic","French"]',
      portfolio_url TEXT NOT NULL DEFAULT '',
      visibility_mode TEXT NOT NULL DEFAULT 'public',
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS candidate_skills (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      skill_name TEXT NOT NULL,
      PRIMARY KEY (user_id, skill_name)
    );

    CREATE TABLE IF NOT EXISTS education (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      institution TEXT NOT NULL,
      degree TEXT NOT NULL,
      field_of_study TEXT NOT NULL,
      start_year INTEGER NOT NULL,
      end_year INTEGER
    );

    CREATE TABLE IF NOT EXISTS experiences (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      company_name TEXT NOT NULL,
      role_title TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      description TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS resumes (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      storage_filename TEXT NOT NULL,
      original_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      is_default INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS companies (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      sector TEXT NOT NULL,
      region_id TEXT NOT NULL REFERENCES regions(id),
      city_id TEXT NOT NULL REFERENCES cities(id),
      website TEXT,
      ice_number TEXT,
      rc_number TEXT,
      employee_count TEXT,
      description_ar TEXT NOT NULL DEFAULT '',
      description_fr TEXT NOT NULL DEFAULT '',
      description_en TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      verification_status TEXT NOT NULL DEFAULT 'unverified',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS company_members (
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      member_role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (company_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS company_verifications (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      submitted_by TEXT NOT NULL REFERENCES profiles(id),
      ice_number TEXT NOT NULL,
      rc_number TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      reviewed_by TEXT REFERENCES profiles(id),
      review_note TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      reviewed_at TEXT
    );

    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      category_id TEXT NOT NULL REFERENCES job_categories(id),
      region_id TEXT NOT NULL REFERENCES regions(id),
      city_id TEXT NOT NULL REFERENCES cities(id),
      title_ar TEXT NOT NULL,
      title_fr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_fr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      contract_type TEXT NOT NULL,
      sector_type TEXT NOT NULL DEFAULT 'private',
      is_remote INTEGER NOT NULL DEFAULT 0,
      experience_years_min INTEGER NOT NULL DEFAULT 0,
      salary_min_mad INTEGER,
      salary_max_mad INTEGER,
      status TEXT NOT NULL DEFAULT 'pending_moderation',
      expires_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS job_skills (
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      skill_name TEXT NOT NULL,
      PRIMARY KEY (job_id, skill_name)
    );

    CREATE TABLE IF NOT EXISTS saved_jobs (
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, job_id)
    );

    CREATE TABLE IF NOT EXISTS applications (
      id TEXT PRIMARY KEY,
      job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
      candidate_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      resume_id TEXT REFERENCES resumes(id) ON DELETE SET NULL,
      cover_letter TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'submitted',
      is_shortlisted INTEGER NOT NULL DEFAULT 0,
      employer_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (job_id, candidate_id)
    );

    CREATE TABLE IF NOT EXISTS application_events (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      status TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      actor_user_id TEXT REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS interviews (
      id TEXT PRIMARY KEY,
      application_id TEXT NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
      scheduled_at TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'video',
      location_or_link TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'scheduled',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS training_providers (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      city_id TEXT REFERENCES cities(id),
      description TEXT NOT NULL DEFAULT '',
      verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS training_courses (
      id TEXT PRIMARY KEY,
      provider_id TEXT NOT NULL REFERENCES training_providers(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      city_id TEXT REFERENCES cities(id),
      delivery_mode TEXT NOT NULL DEFAULT 'online',
      title_ar TEXT NOT NULL,
      title_fr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_fr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      is_free INTEGER NOT NULL DEFAULT 1,
      price_mad INTEGER NOT NULL DEFAULT 0,
      duration_weeks INTEGER NOT NULL DEFAULT 4,
      issues_certificate INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'published',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS training_enrollments (
      id TEXT PRIMARY KEY,
      course_id TEXT NOT NULL REFERENCES training_courses(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      motivation TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'requested',
      certificate_code TEXT,
      certificate_issued_at TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (course_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS gig_tasks (
      id TEXT PRIMARY KEY,
      poster_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      category TEXT NOT NULL,
      city_id TEXT NOT NULL REFERENCES cities(id),
      title_ar TEXT NOT NULL,
      title_fr TEXT NOT NULL,
      title_en TEXT NOT NULL,
      description_ar TEXT NOT NULL,
      description_fr TEXT NOT NULL,
      description_en TEXT NOT NULL,
      budget_mad INTEGER NOT NULL,
      duration_label TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS gig_applications (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES gig_tasks(id) ON DELETE CASCADE,
      applicant_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      proposal TEXT NOT NULL,
      proposed_budget_mad INTEGER,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (task_id, applicant_id)
    );

    CREATE TABLE IF NOT EXISTS gig_reviews (
      id TEXT PRIMARY KEY,
      task_id TEXT NOT NULL REFERENCES gig_tasks(id) ON DELETE CASCADE,
      reviewer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
      comment TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS reports (
      id TEXT PRIMARY KEY,
      reporter_user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      target_type TEXT NOT NULL,
      target_id TEXT NOT NULL,
      reason TEXT NOT NULL,
      details TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'open',
      resolution_note TEXT,
      resolved_by TEXT REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      resolved_at TEXT
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'open',
      reply TEXT,
      assigned_to TEXT REFERENCES profiles(id),
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      body TEXT NOT NULL,
      link TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ai_usage (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      feature TEXT NOT NULL,
      provider TEXT NOT NULL,
      model TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      actor_user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      target_type TEXT NOT NULL,
      target_id TEXT,
      metadata_json TEXT NOT NULL DEFAULT '{}',
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS security_events (
      id TEXT PRIMARY KEY,
      user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
      event_type TEXT NOT NULL,
      severity TEXT NOT NULL DEFAULT 'info',
      details TEXT NOT NULL,
      ip_address TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS translations (
      id TEXT PRIMARY KEY,
      key TEXT NOT NULL UNIQUE,
      value_ar TEXT NOT NULL,
      value_fr TEXT NOT NULL,
      value_en TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE INDEX IF NOT EXISTS idx_jobs_status ON jobs(status);
    CREATE INDEX IF NOT EXISTS idx_jobs_city ON jobs(city_id);
    CREATE INDEX IF NOT EXISTS idx_jobs_category ON jobs(category_id);
    CREATE INDEX IF NOT EXISTS idx_applications_candidate ON applications(candidate_id);
    CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_id);
    CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read);
    CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs(created_at DESC);
  `);
}

function seedDemoData(db: Database.Database) {
  const seedAll = db.transaction(() => {
    const existingRegions = db.prepare('SELECT COUNT(*) as c FROM regions').get() as { c: number };
    if (existingRegions.c === 0) {
      const insertRegion = db.prepare(
        'INSERT INTO regions (id, code, name_ar, name_fr, name_en) VALUES (?, ?, ?, ?, ?)'
      );
  const regions = [
    ['reg-casa-settat', 'MA-06', 'الدار البيضاء - سطات', 'Casablanca-Settat', 'Casablanca-Settat'],
    ['reg-rabat-sale', 'MA-04', 'الرباط - سلا - القنيطرة', 'Rabat-Salé-Kénitra', 'Rabat-Salé-Kénitra'],
    ['reg-tanger-tetouan', 'MA-01', 'طنجة - تطوان - الحسيمة', 'Tanger-Tétouan-Al Hoceïma', 'Tangier-Tetouan-Al Hoceima'],
    ['reg-marrakech-safi', 'MA-07', 'مراكش - آسفي', 'Marrakech-Safi', 'Marrakesh-Safi'],
    ['reg-fes-meknes', 'MA-03', 'فاس - مكناس', 'Fès-Meknès', 'Fes-Meknes'],
    ['reg-souss-massa', 'MA-09', 'سوس - ماسة', 'Souss-Massa', 'Souss-Massa'],
    ['reg-oriental', 'MA-02', 'الشرق', 'Oriental', 'Oriental'],
    ['reg-laayoune', 'MA-11', 'العيون - الساقية الحمراء', 'Laâyoune-Sakia El Hamra', 'Laayoune-Sakia El Hamra'],
  ];
  for (const r of regions) insertRegion.run(...r);

  const insertCity = db.prepare(
    'INSERT INTO cities (id, region_id, name_ar, name_fr, name_en) VALUES (?, ?, ?, ?, ?)'
  );
  const cities = [
    ['city-casablanca', 'reg-casa-settat', 'الدار البيضاء', 'Casablanca', 'Casablanca'],
    ['city-mohammedia', 'reg-casa-settat', 'المحمدية', 'Mohammédia', 'Mohammedia'],
    ['city-rabat', 'reg-rabat-sale', 'الرباط', 'Rabat', 'Rabat'],
    ['city-kenitra', 'reg-rabat-sale', 'القنيطرة', 'Kénitra', 'Kenitra'],
    ['city-tanger', 'reg-tanger-tetouan', 'طنجة', 'Tanger', 'Tangier'],
    ['city-marrakech', 'reg-marrakech-safi', 'مراكش', 'Marrakech', 'Marrakesh'],
    ['city-fes', 'reg-fes-meknes', 'فاس', 'Fès', 'Fes'],
    ['city-agadir', 'reg-souss-massa', 'أكادير', 'Agadir', 'Agadir'],
    ['city-oujda', 'reg-oriental', 'وجدة', 'Oujda', 'Oujda'],
    ['city-laayoune', 'reg-laayoune', 'العيون', 'Laâyoune', 'Laayoune'],
  ];
  for (const c of cities) insertCity.run(...c);

  const insertCat = db.prepare(
    'INSERT INTO job_categories (id, slug, name_ar, name_fr, name_en) VALUES (?, ?, ?, ?, ?)'
  );
  const categories = [
    ['cat-tech', 'tech-digital', 'التكنولوجيا والرقمنة', 'Technologie & Digital', 'Tech & Digital'],
    ['cat-eng', 'engineering-industry', 'الهندسة والصناعة', 'Ingénierie & Industrie', 'Engineering & Industry'],
    ['cat-finance', 'finance-accounting', 'المالية والمحاسبة', 'Finance & Comptabilité', 'Finance & Accounting'],
    ['cat-commerce', 'sales-marketing', 'التجارة والتسويق', 'Commerce & Marketing', 'Sales & Marketing'],
    ['cat-logistics', 'logistics-transport', 'اللوجستيك والنقل', 'Logistique & Transport', 'Logistics & Transport'],
    ['cat-hospitality', 'hospitality-tourism', 'السياحة والفندقة', 'Hôtellerie & Tourisme', 'Hospitality & Tourism'],
    ['cat-artisan', 'trades-services', 'الحرف والخدمات المهنية', 'Métiers & Services', 'Skilled Trades & Services'],
    ['cat-health', 'health-education', 'الصحة والتعليم', 'Santé & Éducation', 'Health & Education'],
  ];
  for (const cat of categories) insertCat.run(...cat);

  const insertSkill = db.prepare(
    'INSERT INTO skills (id, slug, name_ar, name_fr, name_en) VALUES (?, ?, ?, ?, ?)'
  );
  const skills = [
    ['sk-ts', 'typescript', 'تايب سكريبت', 'TypeScript', 'TypeScript'],
    ['sk-react', 'react', 'رياكت', 'React', 'React'],
    ['sk-sql', 'sql', 'قواعد البيانات SQL', 'SQL', 'SQL'],
    ['sk-python', 'python', 'بايثون', 'Python', 'Python'],
    ['sk-excel', 'excel-bi', 'إكسل والتحليل المالي', 'Excel & BI', 'Excel & BI'],
    ['sk-autocad', 'autocad', 'أوتوكاد والهندسة', 'AutoCAD', 'AutoCAD'],
    ['sk-supply', 'supply-chain', 'تدبير سلاسل الإمداد', 'Supply Chain', 'Supply Chain'],
    ['sk-marketing', 'digital-marketing', 'التسويق الرقمي', 'Marketing Digital', 'Digital Marketing'],
    ['sk-electric', 'industrial-maintenance', 'الصيانة الصناعية', 'Maintenance Industrielle', 'Industrial Maintenance'],
    ['sk-french', 'french-b2', 'اللغة الفرنسية المهنية', 'Français Professionnel', 'Business French'],
  ];
  for (const sk of skills) insertSkill.run(...sk);

  // Seed clearly labeled DEMO non-privileged accounts for easy evaluation
  const demoPasswordHash = hashPassword('Demo@Forssati2026');
  const insertProfile = db.prepare(
    `INSERT INTO profiles (id, email, password_hash, full_name, phone, locale, email_verified, mfa_enabled)
     VALUES (?, ?, ?, ?, ?, ?, 1, 0)`
  );
  insertProfile.run('user-demo-cand', 'candidate@demo.forssati.ma', demoPasswordHash, 'سلمى بنعلي · Salma Benali', '+212600112233', 'ar');
  insertProfile.run('user-demo-emp1', 'employer@demo.forssati.ma', demoPasswordHash, 'كريم التازي · Karim Tazi', '+212600445566', 'fr');
  insertProfile.run('user-demo-emp2', 'atlas@demo.forssati.ma', demoPasswordHash, 'نادية العلمي · Nadia El Alami', '+212600778899', 'fr');
  insertProfile.run('user-demo-prov', 'academy@demo.forssati.ma', demoPasswordHash, 'معهد الأطلس للتكوين · Institut Atlas', '+212522112233', 'ar');

  const insertRole = db.prepare('INSERT INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)');
  insertRole.run('user-demo-cand', 'candidate', 'seed');
  insertRole.run('user-demo-emp1', 'employer', 'seed');
  insertRole.run('user-demo-emp2', 'employer', 'seed');
  insertRole.run('user-demo-prov', 'training_provider', 'seed');

  db.prepare(
    `INSERT INTO candidate_profiles (user_id, headline, bio, region_id, city_id, years_experience, preferred_contract, open_to_remote, languages_json, portfolio_url, visibility_mode)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'user-demo-cand',
    'مطورة ويب كاملة المهارات | Full-Stack Web Developer',
    'مهندسة برمجيات بخبرة 3 سنوات في تطوير تطبيقات الويب الحديثة في الدار البيضاء باستخدام React وTypeScript وقواعد البيانات العلائقية.',
    'reg-casa-settat',
    'city-casablanca',
    3,
    'full_time',
    1,
    JSON.stringify(['العربية', 'الفرنسية', 'الإنجليزية']),
    'https://forssati.ma',
    'public'
  );

  const insertCandSkill = db.prepare('INSERT INTO candidate_skills (user_id, skill_name) VALUES (?, ?)');
  for (const s of ['TypeScript', 'React', 'SQL', 'Français Professionnel']) {
    insertCandSkill.run('user-demo-cand', s);
  }

  db.prepare(
    `INSERT INTO education (id, user_id, institution, degree, field_of_study, start_year, end_year)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('edu-1', 'user-demo-cand', 'ENSIAS Rabat', 'Ingénieur d’État', 'Génie Logiciel', 2018, 2023);

  db.prepare(
    `INSERT INTO experiences (id, user_id, company_name, role_title, start_date, end_date, description)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run('exp-1', 'user-demo-cand', 'Casablanca Digital Lab (Demo)', 'Frontend & API Engineer', '2023-09', '2026-06', 'Built customer portals and analytics dashboards.');

  // Demo Companies (one verified, one pending verification so admin workflow is demonstrable)
  const insertCompany = db.prepare(
    `INSERT INTO companies (id, owner_user_id, name, slug, sector, region_id, city_id, website, ice_number, rc_number, employee_count, description_ar, description_fr, description_en, verified, verification_status, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );
  insertCompany.run(
    'comp-demo-1',
    'user-demo-emp1',
    'Maghreb Tech Solutions [Demo]',
    'maghreb-tech-demo',
    'Technologie & Digital',
    'reg-casa-settat',
    'city-casablanca',
    'https://example.com',
    '001528493000042',
    'RC-482910-CASA',
    '51-200',
    'شركة تجريبية متخصصة في الحلول الرقمية وهندسة البرمجيات بالدار البيضاء.',
    'Entreprise de démonstration spécialisée dans les solutions numériques à Casablanca.',
    'Demo technology and software engineering company based in Casablanca Finance City.',
    1,
    'verified'
  );
  insertCompany.run(
    'comp-demo-2',
    'user-demo-emp2',
    'Atlas Logistics Tangier [Demo]',
    'atlas-logistics-demo',
    'Logistique & Transport',
    'reg-tanger-tetouan',
    'city-tanger',
    'https://example.com',
    '002849102000018',
    'RC-192044-TNG',
    '201-500',
    'مؤسسة تجريبية للنقل واللوجستيك المينائي بميناء طنجة المتوسط.',
    'Entreprise de démonstration opérant dans la logistique portuaire à Tanger Med.',
    'Demo port logistics and supply chain operator serving Tangier Med.',
    0,
    'pending'
  );

  db.prepare('INSERT INTO company_members (company_id, user_id, member_role) VALUES (?, ?, ?)').run('comp-demo-1', 'user-demo-emp1', 'owner');
  db.prepare('INSERT INTO company_members (company_id, user_id, member_role) VALUES (?, ?, ?)').run('comp-demo-2', 'user-demo-emp2', 'owner');

  db.prepare(
    `INSERT INTO company_verifications (id, company_id, submitted_by, ice_number, rc_number, notes, status)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    'verif-demo-2',
    'comp-demo-2',
    'user-demo-emp2',
    '002849102000018',
    'RC-192044-TNG',
    'Demo verification dossier awaiting moderator/admin review.',
    'pending'
  );

  // Demo Jobs (published + 1 pending_moderation)
  const insertJob = db.prepare(
    `INSERT INTO jobs (id, company_id, category_id, region_id, city_id, title_ar, title_fr, title_en, description_ar, description_fr, description_en, contract_type, sector_type, is_remote, experience_years_min, salary_min_mad, salary_max_mad, status, expires_at, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`
  );

  insertJob.run(
    'job-demo-1',
    'comp-demo-1',
    'cat-tech',
    'reg-casa-settat',
    'city-casablanca',
    '[نموذج تجريبي] مطور برمجيات Full-Stack React & TypeScript',
    '[Démo] Développeur Full-Stack React & TypeScript',
    '[Demo] Full-Stack Engineer (React & TypeScript)',
    'نبحث عن مطور(ة) ويب للمساهمة في بناء منصات رقمية عالية الجودة. لا يُطلب من المترشح أي رسوم إطلاقاً.',
    'Nous recherchons un(e) développeur(se) Full-Stack pour concevoir des plateformes web évolutives à Casablanca.',
    'Join our Casablanca engineering team building accessible web platforms. Candidates never pay application fees.',
    'full_time',
    'private',
    1,
    2,
    12000,
    18000,
    'published',
    '2027-06-30'
  );

  insertJob.run(
    'job-demo-2',
    'comp-demo-1',
    'cat-finance',
    'reg-rabat-sale',
    'city-rabat',
    '[نموذج تجريبي] محلل بيانات مالية ومحاسبة',
    '[Démo] Analyste Données Financières & BI',
    '[Demo] Financial Data & BI Analyst',
    'تحليل المؤشرات المالية وإعداد تقارير الأداء الشهرية باستخدام SQL وExcel.',
    'Analyse des indicateurs financiers et élaboration des tableaux de bord sous SQL et Excel.',
    'Analyze financial performance indicators and build monthly reporting pipelines with SQL and Excel.',
    'full_time',
    'private',
    0,
    1,
    9500,
    14000,
    'published',
    '2027-05-15'
  );

  insertJob.run(
    'job-demo-3',
    'comp-demo-2',
    'cat-logistics',
    'reg-tanger-tetouan',
    'city-tanger',
    '[نموذج تجريبي] منسق عمليات لوجستية - طنجة المتوسط',
    '[Démo] Coordinateur Logistique Portuaire — Tanger Med',
    '[Demo] Port Logistics Coordinator — Tangier Med',
    'تنسيق عمليات الشحن والاستيراد والتصدير ومتابعة سلاسل الإمداد.',
    'Coordination des flux import/export et suivi de la chaîne logistique à Tanger Med.',
    'Coordinate import/export operations and supply chain workflows at Tangier Med.',
    'temporary',
    'private',
    0,
    2,
    8000,
    11500,
    'published',
    '2027-04-30'
  );

  insertJob.run(
    'job-demo-4',
    'comp-demo-1',
    'cat-tech',
    'reg-marrakech-safi',
    'city-marrakech',
    '[نموذج تجريبي] تدريب مهني في التسويق الرقمي',
    '[Démo] Stage PFE Marketing Digital & Contenu',
    '[Demo] Digital Marketing & Content Internship',
    'فرصة تدريب لمدة 6 أشهر مع تأطير مهني ومكافأة شهرية في مراكش أو عن بعد.',
    'Stage de 6 mois avec encadrement professionnel et indemnité mensuelle à Marrakech ou en hybride.',
    '6-month mentored internship in Marrakech or hybrid remote with monthly stipend.',
    'internship',
    'private',
    1,
    0,
    3500,
    4500,
    'published',
    '2027-05-01'
  );

  insertJob.run(
    'job-demo-5',
    'comp-demo-2',
    'cat-eng',
    'reg-souss-massa',
    'city-agadir',
    '[نموذج تجريبي] تقني صيانة صناعية (قيد المراجعة)',
    '[Démo] Technicien Maintenance Industrielle (En attente)',
    '[Demo] Industrial Maintenance Technician (Pending Review)',
    'صيانة المعدات الصناعية والتبريد بمدينة أكادير — إعلان بانتظار موافقة المشرف.',
    'Maintenance des équipements industriels à Agadir — offre en attente de modération.',
    'Industrial equipment maintenance in Agadir — awaiting moderator approval.',
    'seasonal',
    'private',
    0,
    1,
    6500,
    9000,
    'pending_moderation',
    '2027-06-01'
  );

  const insertJobSkill = db.prepare('INSERT INTO job_skills (job_id, skill_name) VALUES (?, ?)');
  for (const s of ['TypeScript', 'React', 'SQL', 'Français Professionnel']) insertJobSkill.run('job-demo-1', s);
  for (const s of ['SQL', 'Excel & BI', 'Français Professionnel']) insertJobSkill.run('job-demo-2', s);
  for (const s of ['Supply Chain', 'Français Professionnel']) insertJobSkill.run('job-demo-3', s);
  for (const s of ['Marketing Digital', 'Français Professionnel']) insertJobSkill.run('job-demo-4', s);
  for (const s of ['Maintenance Industrielle']) insertJobSkill.run('job-demo-5', s);
    }

    const existingProviders = db.prepare('SELECT COUNT(*) as c FROM training_providers').get() as { c: number };
    if (existingProviders.c === 0) {
      // Training Provider & Courses
      db.prepare(
        `INSERT INTO training_providers (id, owner_user_id, name, city_id, description, verified, is_demo)
         VALUES (?, ?, ?, ?, ?, 1, 1)`
      ).run(
        'prov-demo-1',
        'user-demo-prov',
        'Institut Atlas Compétences [Demo]',
        'city-rabat',
        'مركز تكوين مهني معتمد يقدم دورات تطبيقية في الرقمنة واللغات والمهن التقنية.'
      );

      const insertCourse = db.prepare(
        `INSERT INTO training_courses (id, provider_id, category, city_id, delivery_mode, title_ar, title_fr, title_en, description_ar, description_fr, description_en, is_free, price_mad, duration_weeks, issues_certificate, status, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 1)`
      );
      insertCourse.run(
        'course-demo-1',
        'prov-demo-1',
        'Tech & Digital',
        'city-rabat',
        'online',
        '[نموذج تجريبي] تطوير الويب الحديث باستخدام React وSQL',
        '[Démo] Développement Web Moderne avec React & SQL',
        '[Demo] Modern Web Engineering with React & SQL',
        'دورة مجانية تطبيقية لبناء تطبيقات ويب كاملة مع شهادة من مركز معتمد.',
        'Formation gratuite pratique pour concevoir des applications web complètes avec certificat vérifié.',
        'Hands-on free bootcamp covering React, TypeScript, and SQL with verified provider certificate.',
        1,
        0,
        6,
        1
      );
      insertCourse.run(
        'course-demo-2',
        'prov-demo-1',
        'Logistics & Supply Chain',
        'city-tanger',
        'hybrid',
        '[نموذج تجريبي] تدبير سلاسل الإمداد والموانئ',
        '[Démo] Gestion de la Supply Chain Portuaire',
        '[Demo] Port & Supply Chain Management',
        'ورشة مهنية مكثفة موجهة للراغبين في العمل بالمناطق اللوجستية.',
        'Atelier intensif destiné aux professionnels et jeunes diplômés du secteur logistique.',
        'Intensive workshop tailored to port operations and logistics planning in northern Morocco.',
        0,
        1200,
        4,
        1
      );
    }

    const existingGigs = db.prepare('SELECT COUNT(*) as c FROM gig_tasks').get() as { c: number };
    if (existingGigs.c === 0) {
      // Gig Tasks
      const insertGig = db.prepare(
        `INSERT INTO gig_tasks (id, poster_id, category, city_id, title_ar, title_fr, title_en, description_ar, description_fr, description_en, budget_mad, duration_label, status, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)`
      );
      insertGig.run(
        'gig-demo-1',
        'user-demo-emp1',
        'Design & Digital',
        'city-casablanca',
        '[نموذج تجريبي] تعريب وتنسيق ملف تعريفي لشركة ناشئة',
        '[Démo] Traduction AR/FR et mise en page d’un dossier entreprise',
        '[Demo] Bilingual AR/FR Company Profile Layout',
        'مهمة مستقلة قصيرة لإعداد وترجمة ملف تعريفي من 10 صفحات باللغتين العربية والفرنسية.',
        'Mission freelance courte pour traduire et mettre en page une plaquette de 10 pages AR/FR.',
        'Short-term freelance mission to translate and format a 10-page AR/FR company brochure.',
        2500,
        '5 days'
      );
      insertGig.run(
        'gig-demo-2',
        'user-demo-emp2',
        'Skilled Trades & Field',
        'city-marrakech',
        '[نموذج تجريبي] تركيب وصيانة شبكة كاميرات مراقبة لمستودع',
        '[Démo] Installation et maintenance réseau CCTV pour entrepôt',
        '[Demo] Warehouse CCTV & Network Setup Mission',
        'مهمة تقنية ميدانية لمدة يومين في مراكش — يتم الاتفاق المباشر بين الطرفين دون وسيط مالي.',
        'Mission technique de 2 jours à Marrakech — accord direct entre les parties sans paiement sur plateforme.',
        '2-day on-site technical mission in Marrakesh — direct agreement between parties without on-platform escrow.',
        1800,
        '2 days'
      );
    }

    // Platform settings & translations
    db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`).run('ai_daily_limit_per_user', '20');
    db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`).run('require_job_moderation', 'true');
    db.prepare(`INSERT OR IGNORE INTO platform_settings (key, value) VALUES (?, ?)`).run('require_company_verification_badge', 'true');

    db.prepare(
      `INSERT OR IGNORE INTO translations (id, key, value_ar, value_fr, value_en) VALUES (?, ?, ?, ?, ?)`
    ).run('tr-1', 'safety.banner', 'فرصتي مجانية تماماً للباحثين عن عمل — لا تدفع أبداً مقابل التقديم', 'FORSSATI est 100% gratuit pour les candidats — ne payez jamais pour postuler', 'FORSSATI is 100% free for job seekers — never pay to apply');
  });

  seedAll();
}
