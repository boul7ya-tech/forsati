import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import multer from 'multer';
import { z } from 'zod';
import type Database from 'better-sqlite3';
import {
  canAccessPrivateResume,
  computeTransparentJobMatch,
  calculateCandidateProfileCompletion,
  hasPermission,
  isSafeHttpUrl,
  SELF_REGISTERABLE_ROLES,
  ALL_ROLES,
  validatePasswordStrength,
  validateResumeUploadMeta,
} from '../src/lib/domain';
import type { UserRole, ContractType } from '../src/types/forssati';
import {
  attachSessionMiddleware,
  createRateLimiter,
  generateSessionToken,
  hashPassword,
  requireAuth,
  requirePermission,
  verifyPassword,
  writeAuditLog,
  writeSecurityEvent,
  type AuthedRequest,
} from './security';
import { runForssatiAI } from './ai';
import { checkSupabaseConnection } from './supabase';
import {
  getNotificationIntegrationsStatus,
  sendOptionalEmailNotification,
  sendOptionalWhatsAppNotification,
} from './notifications';

const UPLOAD_BASE_DIR = path.resolve(process.cwd(), 'data', 'uploads', 'resumes');
fs.mkdirSync(UPLOAD_BASE_DIR, { recursive: true });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function escapeCsvCell(val: unknown): string {
  const str = String(val ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function createApiRouter(db: Database.Database): express.Router {
  const router = express.Router();
  router.use(attachSessionMiddleware(db));

  const authLimiter = createRateLimiter({ keyPrefix: 'auth', windowMs: 60_000, maxRequests: 30 });
  const aiLimiter = createRateLimiter({ keyPrefix: 'ai', windowMs: 60_000, maxRequests: 15 });
  const writeLimiter = createRateLimiter({ keyPrefix: 'write', windowMs: 60_000, maxRequests: 60 });

  router.get('/health', async (_req, res) => {
    const supabase = await checkSupabaseConnection();
    res.json({
      status: 'ok',
      service: 'forssati-api',
      supabase,
      integrations: getNotificationIntegrationsStatus(),
    });
  });

  router.get('/health/supabase', async (_req, res) => {
    const status = await checkSupabaseConnection();
    res.status(status.connected ? 200 : 503).json(status);
  });

  // ==========================================
  // META & TRANSLATIONS
  // ==========================================
  router.get('/meta', (_req, res) => {
    const regions = db.prepare('SELECT id, code, name_ar as nameAr, name_fr as nameFr, name_en as nameEn FROM regions ORDER BY code').all();
    const cities = db.prepare('SELECT id, region_id as regionId, name_ar as nameAr, name_fr as nameFr, name_en as nameEn FROM cities ORDER BY name_en').all();
    const categories = db.prepare(
      `SELECT jc.id, jc.slug, jc.name_ar as nameAr, jc.name_fr as nameFr, jc.name_en as nameEn,
              (SELECT COUNT(*) FROM jobs j WHERE j.category_id = jc.id AND j.status = 'published') as jobCount
       FROM job_categories jc ORDER BY jc.name_en`
    ).all();
    const skills = db.prepare('SELECT id, slug, name_ar as nameAr, name_fr as nameFr, name_en as nameEn FROM skills ORDER BY name_en').all();

    const stats = {
      publishedJobs: (db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status = 'published'").get() as { c: number }).c,
      verifiedCompanies: (db.prepare('SELECT COUNT(*) as c FROM companies WHERE verified = 1').get() as { c: number }).c,
      publishedCourses: (db.prepare("SELECT COUNT(*) as c FROM training_courses WHERE status = 'published'").get() as { c: number }).c,
      openGigs: (db.prepare("SELECT COUNT(*) as c FROM gig_tasks WHERE status = 'open'").get() as { c: number }).c,
    };

    res.json({ regions, cities, categories, skills, stats });
  });

  // ==========================================
  // AUTH & FIRST-RUN ADMIN BOOTSTRAP
  // ==========================================
  router.get('/auth/bootstrap-status', (_req, res) => {
    const row = db
      .prepare("SELECT COUNT(*) as c FROM user_roles WHERE role IN ('admin', 'super_admin')")
      .get() as { c: number };
    res.json({ adminClaimed: row.c > 0 });
  });

  router.post('/auth/admin-bootstrap', authLimiter, (req, res) => {
    const existingAdmin = db
      .prepare("SELECT COUNT(*) as c FROM user_roles WHERE role IN ('admin', 'super_admin')")
      .get() as { c: number };

    if (existingAdmin.c > 0) {
      return res.status(409).json({ error: 'Administrator account has already been claimed.' });
    }

    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      fullName: z.string().min(2).max(100),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid input', details: parsed.error.flatten() });
    }
    const pwCheck = validatePasswordStrength(parsed.data.password);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.reason });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const exists = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email);
    if (exists) {
      return res.status(409).json({ error: 'Email already registered.' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO profiles (id, email, password_hash, full_name, locale, email_verified, mfa_enabled)
         VALUES (?, ?, ?, ?, 'ar', 1, 0)`
      ).run(userId, email, passwordHash, parsed.data.fullName.trim());

      db.prepare('INSERT INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)').run(
        userId,
        'super_admin',
        'bootstrap'
      );
      db.prepare('INSERT INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)').run(
        userId,
        'admin',
        'bootstrap'
      );
      writeAuditLog(db, {
        actorUserId: userId,
        action: 'ADMIN_BOOTSTRAP_CLAIMED',
        targetType: 'profile',
        targetId: userId,
        ipAddress: req.ip,
      });
    });
    tx();

    const { rawToken, tokenHash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, ip_address) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      userId,
      expiresAt,
      req.ip ?? null
    );

    res.status(201).json({
      token: rawToken,
      user: {
        id: userId,
        email,
        fullName: parsed.data.fullName.trim(),
        locale: 'ar',
        emailVerified: true,
        mfaEnabled: false,
        roles: ['super_admin', 'admin'],
      },
    });
  });

  router.post('/auth/register', authLimiter, (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(8),
      fullName: z.string().min(2).max(120),
      role: z.enum(['candidate', 'employer', 'training_provider']).default('candidate'),
      locale: z.enum(['ar', 'fr', 'en']).default('ar'),
      companyName: z.string().max(120).optional(),
      cityId: z.string().optional(),
      regionId: z.string().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid registration data.' });
    }
    if (!SELF_REGISTERABLE_ROLES.includes(parsed.data.role)) {
      return res.status(403).json({ error: 'Requested role cannot be self-assigned.' });
    }
    const pwCheck = validatePasswordStrength(parsed.data.password);
    if (!pwCheck.valid) {
      return res.status(400).json({ error: pwCheck.reason });
    }

    const email = parsed.data.email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email);
    if (existing) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const userId = crypto.randomUUID();
    const passwordHash = hashPassword(parsed.data.password);
    const verifyToken = crypto.randomBytes(20).toString('hex');
    const verifyExpires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    let createdCompanyId: string | null = null;
    let createdProviderId: string | null = null;

    const cityId = parsed.data.cityId || 'city-casablanca';
    const regionId = parsed.data.regionId || 'reg-casa-settat';

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO profiles (id, email, password_hash, full_name, locale, email_verified)
         VALUES (?, ?, ?, ?, ?, 0)`
      ).run(userId, email, passwordHash, parsed.data.fullName.trim(), parsed.data.locale);

      db.prepare('INSERT INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)').run(
        userId,
        parsed.data.role,
        'self_registration'
      );

      db.prepare(
        'INSERT INTO email_verification_tokens (token, user_id, expires_at) VALUES (?, ?, ?)'
      ).run(verifyToken, userId, verifyExpires);

      if (parsed.data.role === 'candidate') {
        db.prepare(
          `INSERT INTO candidate_profiles (user_id, region_id, city_id) VALUES (?, ?, ?)`
        ).run(userId, regionId, cityId);
      } else if (parsed.data.role === 'employer') {
        createdCompanyId = crypto.randomUUID();
        const cname = (parsed.data.companyName || parsed.data.fullName).trim();
        const slug = `${cname.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'company'}-${userId.slice(0, 6)}`;
        db.prepare(
          `INSERT INTO companies (id, owner_user_id, name, slug, sector, region_id, city_id, verified, verification_status)
           VALUES (?, ?, ?, ?, 'General', ?, ?, 0, 'unverified')`
        ).run(createdCompanyId, userId, cname, slug, regionId, cityId);
        db.prepare(
          `INSERT INTO company_members (company_id, user_id, member_role) VALUES (?, ?, 'owner')`
        ).run(createdCompanyId, userId);
      } else if (parsed.data.role === 'training_provider') {
        createdProviderId = crypto.randomUUID();
        db.prepare(
          `INSERT INTO training_providers (id, owner_user_id, name, city_id, verified)
           VALUES (?, ?, ?, ?, 0)`
        ).run(createdProviderId, userId, (parsed.data.companyName || parsed.data.fullName).trim(), cityId);
      }

      writeSecurityEvent(db, {
        userId,
        eventType: 'USER_REGISTERED',
        severity: 'info',
        details: `Registered with role ${parsed.data.role}`,
        ipAddress: req.ip,
      });
    });
    tx();

    const { rawToken, tokenHash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, ip_address) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      userId,
      expiresAt,
      req.ip ?? null
    );

    res.status(201).json({
      token: rawToken,
      verificationTokenPreview: verifyToken,
      user: {
        id: userId,
        email,
        fullName: parsed.data.fullName.trim(),
        locale: parsed.data.locale,
        emailVerified: false,
        mfaEnabled: false,
        roles: [parsed.data.role],
        companyId: createdCompanyId,
        providerId: createdProviderId,
      },
    });
  });

  router.post('/auth/login', authLimiter, (req, res) => {
    const schema = z.object({
      email: z.string().email(),
      password: z.string().min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Valid email and password are required.' });
    }
    const email = parsed.data.email.trim().toLowerCase();
    const userRow = db
      .prepare('SELECT id, email, password_hash, full_name, locale, email_verified, mfa_enabled, is_active FROM profiles WHERE email = ?')
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          full_name: string;
          locale: 'ar' | 'fr' | 'en';
          email_verified: number;
          mfa_enabled: number;
          is_active: number;
        }
      | undefined;

    if (!userRow || !verifyPassword(parsed.data.password, userRow.password_hash)) {
      writeSecurityEvent(db, {
        userId: userRow?.id ?? null,
        eventType: 'FAILED_LOGIN',
        severity: 'warning',
        details: `Failed login attempt for ${email}`,
        ipAddress: req.ip,
      });
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    if (!userRow.is_active) {
      return res.status(403).json({ error: 'Account is suspended or deactivated.' });
    }

    const roles = (
      db.prepare('SELECT role FROM user_roles WHERE user_id = ?').all(userRow.id) as Array<{ role: UserRole }>
    ).map((r) => r.role);

    const companyRow = db
      .prepare('SELECT company_id FROM company_members WHERE user_id = ? LIMIT 1')
      .get(userRow.id) as { company_id: string } | undefined;
    const providerRow = db
      .prepare('SELECT id FROM training_providers WHERE owner_user_id = ? LIMIT 1')
      .get(userRow.id) as { id: string } | undefined;

    const { rawToken, tokenHash } = generateSessionToken();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, ip_address) VALUES (?, ?, ?, ?)').run(
      tokenHash,
      userRow.id,
      expiresAt,
      req.ip ?? null
    );

    res.json({
      token: rawToken,
      user: {
        id: userRow.id,
        email: userRow.email,
        fullName: userRow.full_name,
        locale: userRow.locale,
        emailVerified: Boolean(userRow.email_verified),
        mfaEnabled: Boolean(userRow.mfa_enabled),
        roles,
        companyId: companyRow?.company_id ?? null,
        providerId: providerRow?.id ?? null,
      },
    });
  });

  router.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    if (req.sessionTokenHash) {
      db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE token_hash = ?").run(
        req.sessionTokenHash
      );
    }
    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  router.post('/auth/verify-email', authLimiter, (req, res) => {
    const token = String(req.body?.token || '').trim();
    if (!token) return res.status(400).json({ error: 'Verification token is required.' });

    const row = db
      .prepare('SELECT token, user_id, expires_at, used_at FROM email_verification_tokens WHERE token = ?')
      .get(token) as { token: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired verification token.' });
    }

    db.transaction(() => {
      db.prepare("UPDATE email_verification_tokens SET used_at = datetime('now') WHERE token = ?").run(token);
      db.prepare("UPDATE profiles SET email_verified = 1, updated_at = datetime('now') WHERE id = ?").run(row.user_id);
    })();
    res.json({ ok: true });
  });

  router.post('/auth/request-reset', authLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const userRow = db.prepare('SELECT id FROM profiles WHERE email = ?').get(email) as { id: string } | undefined;
    if (!userRow) {
      // Do not enumerate accounts
      return res.json({ ok: true, message: 'If the email exists, a reset code was issued.' });
    }
    const token = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    db.prepare('INSERT INTO password_reset_tokens (token, user_id, expires_at) VALUES (?, ?, ?)').run(
      token,
      userRow.id,
      expiresAt
    );
    res.json({ ok: true, resetTokenPreview: token });
  });

  router.post('/auth/reset-password', authLimiter, (req, res) => {
    const schema = z.object({
      token: z.string().min(6),
      newPassword: z.string().min(8),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid input.' });

    const pwCheck = validatePasswordStrength(parsed.data.newPassword);
    if (!pwCheck.valid) return res.status(400).json({ error: pwCheck.reason });

    const row = db
      .prepare('SELECT token, user_id, expires_at, used_at FROM password_reset_tokens WHERE token = ?')
      .get(parsed.data.token.trim()) as
      | { token: string; user_id: string; expires_at: string; used_at: string | null }
      | undefined;
    if (!row || row.used_at || new Date(row.expires_at).getTime() < Date.now()) {
      return res.status(400).json({ error: 'Invalid or expired reset token.' });
    }

    const newHash = hashPassword(parsed.data.newPassword);
    db.transaction(() => {
      db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE token = ?").run(row.token);
      db.prepare("UPDATE profiles SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(newHash, row.user_id);
      db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ?").run(row.user_id);
      writeSecurityEvent(db, {
        userId: row.user_id,
        eventType: 'PASSWORD_RESET_COMPLETED',
        severity: 'info',
        details: 'Password reset via token and active sessions revoked',
        ipAddress: req.ip,
      });
    })();

    res.json({ ok: true });
  });

  router.post('/auth/mfa/toggle', requireAuth, (req: AuthedRequest, res) => {
    const enabled = Boolean(req.body?.enabled);
    db.prepare("UPDATE profiles SET mfa_enabled = ?, updated_at = datetime('now') WHERE id = ?").run(
      enabled ? 1 : 0,
      req.user!.id
    );
    writeAuditLog(db, {
      actorUserId: req.user!.id,
      action: enabled ? 'MFA_ENABLED' : 'MFA_DISABLED',
      targetType: 'profile',
      targetId: req.user!.id,
    });
    res.json({ mfaEnabled: enabled });
  });

  // ==========================================
  // JOBS SEARCH, DETAILS, SAVE, APPLY
  // ==========================================
  router.get('/jobs', (req: AuthedRequest, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const categoryId = String(req.query.categoryId || '').trim();
    const regionId = String(req.query.regionId || '').trim();
    const cityId = String(req.query.cityId || '').trim();
    const contractType = String(req.query.contractType || '').trim();
    const sectorType = String(req.query.sectorType || '').trim();
    const remote = String(req.query.remote || '').trim();
    const experienceLevel = String(req.query.experienceLevel || '').trim();
    const salaryMin = Number(req.query.salaryMin || 0);
    const page = Math.max(1, Number(req.query.page || 1));
    const pageSize = Math.min(50, Math.max(1, Number(req.query.pageSize || 12)));
    const sort = String(req.query.sort || 'newest');

    const conditions: string[] = ["j.status = 'published'"];
    const params: unknown[] = [];

    if (q) {
      conditions.push(
        '(LOWER(j.title_ar) LIKE ? OR LOWER(j.title_fr) LIKE ? OR LOWER(j.title_en) LIKE ? OR LOWER(c.name) LIKE ?)'
      );
      const pattern = `%${q}%`;
      params.push(pattern, pattern, pattern, pattern);
    }
    if (categoryId) {
      conditions.push('j.category_id = ?');
      params.push(categoryId);
    }
    if (regionId) {
      conditions.push('j.region_id = ?');
      params.push(regionId);
    }
    if (cityId) {
      conditions.push('j.city_id = ?');
      params.push(cityId);
    }
    if (contractType) {
      conditions.push('j.contract_type = ?');
      params.push(contractType);
    }
    if (sectorType) {
      conditions.push('j.sector_type = ?');
      params.push(sectorType);
    }
    if (remote === 'true' || remote === '1') {
      conditions.push('j.is_remote = 1');
    }
    if (experienceLevel === 'entry') {
      conditions.push('COALESCE(j.experience_years_min, 0) <= 1');
    } else if (experienceLevel === 'mid') {
      conditions.push('COALESCE(j.experience_years_min, 0) BETWEEN 2 AND 4');
    } else if (experienceLevel === 'senior') {
      conditions.push('COALESCE(j.experience_years_min, 0) >= 5');
    }
    if (salaryMin > 0) {
      conditions.push('COALESCE(j.salary_max_mad, j.salary_min_mad, 0) >= ?');
      params.push(salaryMin);
    }

    const whereSql = conditions.join(' AND ');
    const orderSql =
      sort === 'salary_desc'
        ? 'COALESCE(j.salary_max_mad, j.salary_min_mad, 0) DESC, j.created_at DESC'
        : 'j.created_at DESC';

    const countRow = db
      .prepare(`SELECT COUNT(*) as total FROM jobs j JOIN companies c ON c.id = j.company_id WHERE ${whereSql}`)
      .get(...params) as { total: number };

    const rows = db
      .prepare(
        `SELECT j.*, c.name as company_name, c.verified as company_verified,
                ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en,
                r.name_ar as region_ar, r.name_fr as region_fr, r.name_en as region_en,
                cat.name_ar as cat_ar, cat.name_fr as cat_fr, cat.name_en as cat_en
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         JOIN cities ci ON ci.id = j.city_id
         JOIN regions r ON r.id = j.region_id
         JOIN job_categories cat ON cat.id = j.category_id
         WHERE ${whereSql}
         ORDER BY ${orderSql}
         LIMIT ? OFFSET ?`
      )
      .all(...params, pageSize, (page - 1) * pageSize) as Array<Record<string, unknown>>;

    const savedSet = new Set<string>();
    const appliedSet = new Set<string>();
    if (req.user) {
      const sRows = db.prepare('SELECT job_id FROM saved_jobs WHERE user_id = ?').all(req.user.id) as Array<{ job_id: string }>;
      sRows.forEach((s) => savedSet.add(s.job_id));
      const aRows = db.prepare('SELECT job_id FROM applications WHERE candidate_id = ?').all(req.user.id) as Array<{ job_id: string }>;
      aRows.forEach((a) => appliedSet.add(a.job_id));
    }

    const items = rows.map((row) => {
      const skillRows = db.prepare('SELECT skill_name FROM job_skills WHERE job_id = ?').all(row.id) as Array<{ skill_name: string }>;
      return {
        id: row.id,
        companyId: row.company_id,
        companyName: row.company_name,
        companyVerified: Boolean(row.company_verified),
        categoryId: row.category_id,
        categoryNames: { ar: row.cat_ar, fr: row.cat_fr, en: row.cat_en },
        regionId: row.region_id,
        regionNames: { ar: row.region_ar, fr: row.region_fr, en: row.region_en },
        cityId: row.city_id,
        cityNames: { ar: row.city_ar, fr: row.city_fr, en: row.city_en },
        titleAr: row.title_ar,
        titleFr: row.title_fr,
        titleEn: row.title_en,
        descriptionAr: row.description_ar,
        descriptionFr: row.description_fr,
        descriptionEn: row.description_en,
        contractType: row.contract_type,
        sectorType: row.sector_type,
        isRemote: Boolean(row.is_remote),
        experienceYearsMin: row.experience_years_min,
        salaryMinMad: row.salary_min_mad,
        salaryMaxMad: row.salary_max_mad,
        status: row.status,
        expiresAt: row.expires_at,
        isDemo: Boolean(row.is_demo),
        skills: skillRows.map((s) => s.skill_name),
        createdAt: row.created_at,
        isSaved: savedSet.has(String(row.id)),
        hasApplied: appliedSet.has(String(row.id)),
      };
    });

    res.json({
      items,
      total: countRow.total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(countRow.total / pageSize)),
    });
  });

  router.get('/jobs/:id', (req: AuthedRequest, res) => {
    const row = db
      .prepare(
        `SELECT j.*, c.name as company_name, c.verified as company_verified, c.sector as company_sector,
                ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en,
                r.name_ar as region_ar, r.name_fr as region_fr, r.name_en as region_en,
                cat.name_ar as cat_ar, cat.name_fr as cat_fr, cat.name_en as cat_en
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         JOIN cities ci ON ci.id = j.city_id
         JOIN regions r ON r.id = j.region_id
         JOIN job_categories cat ON cat.id = j.category_id
         WHERE j.id = ?`
      )
      .get(req.params.id) as Record<string, unknown> | undefined;

    if (!row) return res.status(404).json({ error: 'Job not found' });

    const skills = (
      db.prepare('SELECT skill_name FROM job_skills WHERE job_id = ?').all(row.id) as Array<{ skill_name: string }>
    ).map((s) => s.skill_name);

    let isSaved = false;
    let hasApplied = false;
    let matchBreakdown = null;

    if (req.user) {
      isSaved = Boolean(db.prepare('SELECT 1 FROM saved_jobs WHERE user_id = ? AND job_id = ?').get(req.user.id, row.id));
      hasApplied = Boolean(db.prepare('SELECT 1 FROM applications WHERE candidate_id = ? AND job_id = ?').get(req.user.id, row.id));
      const cp = db.prepare('SELECT * FROM candidate_profiles WHERE user_id = ?').get(req.user.id) as Record<string, unknown> | undefined;
      if (cp) {
        const cSkills = (
          db.prepare('SELECT skill_name FROM candidate_skills WHERE user_id = ?').all(req.user.id) as Array<{ skill_name: string }>
        ).map((s) => s.skill_name);
        matchBreakdown = computeTransparentJobMatch(
          {
            skills: cSkills,
            cityId: String(cp.city_id || ''),
            regionId: String(cp.region_id || ''),
            yearsExperience: Number(cp.years_experience || 0),
            preferredContract: (cp.preferred_contract as ContractType | '') || '',
            openToRemote: Boolean(cp.open_to_remote),
          },
          {
            skills,
            cityId: String(row.city_id),
            regionId: String(row.region_id),
            isRemote: Boolean(row.is_remote),
            contractType: row.contract_type as ContractType,
            experienceYearsMin: Number(row.experience_years_min || 0),
          }
        );
      }
    }

    const related = db
      .prepare(
        `SELECT j.id, j.title_ar as titleAr, j.title_fr as titleFr, j.title_en as titleEn,
                j.contract_type as contractType, c.name as companyName, ci.name_fr as cityFr, ci.name_ar as cityAr, ci.name_en as cityEn
         FROM jobs j
         JOIN companies c ON c.id = j.company_id
         JOIN cities ci ON ci.id = j.city_id
         WHERE j.status = 'published' AND j.id != ? AND (j.category_id = ? OR j.city_id = ?)
         ORDER BY j.created_at DESC LIMIT 3`
      )
      .all(row.id, row.category_id, row.city_id);

    res.json({
      job: {
        id: row.id,
        companyId: row.company_id,
        companyName: row.company_name,
        companyVerified: Boolean(row.company_verified),
        companySector: row.company_sector,
        categoryId: row.category_id,
        categoryNames: { ar: row.cat_ar, fr: row.cat_fr, en: row.cat_en },
        regionId: row.region_id,
        regionNames: { ar: row.region_ar, fr: row.region_fr, en: row.region_en },
        cityId: row.city_id,
        cityNames: { ar: row.city_ar, fr: row.city_fr, en: row.city_en },
        titleAr: row.title_ar,
        titleFr: row.title_fr,
        titleEn: row.title_en,
        descriptionAr: row.description_ar,
        descriptionFr: row.description_fr,
        descriptionEn: row.description_en,
        contractType: row.contract_type,
        sectorType: row.sector_type,
        isRemote: Boolean(row.is_remote),
        experienceYearsMin: row.experience_years_min,
        salaryMinMad: row.salary_min_mad,
        salaryMaxMad: row.salary_max_mad,
        status: row.status,
        expiresAt: row.expires_at,
        isDemo: Boolean(row.is_demo),
        skills,
        createdAt: row.created_at,
        isSaved,
        hasApplied,
      },
      matchBreakdown,
      related,
    });
  });

  router.post('/jobs/:id/save', requireAuth, (req: AuthedRequest, res) => {
    const job = db.prepare('SELECT id FROM jobs WHERE id = ?').get(req.params.id);
    if (!job) return res.status(404).json({ error: 'Job not found' });

    const existing = db
      .prepare('SELECT 1 FROM saved_jobs WHERE user_id = ? AND job_id = ?')
      .get(req.user!.id, req.params.id);
    if (existing) {
      db.prepare('DELETE FROM saved_jobs WHERE user_id = ? AND job_id = ?').run(req.user!.id, req.params.id);
      return res.json({ saved: false });
    }
    db.prepare('INSERT INTO saved_jobs (user_id, job_id) VALUES (?, ?)').run(req.user!.id, req.params.id);
    res.json({ saved: true });
  });

  router.post('/jobs/:id/apply', requirePermission('apply_job'), writeLimiter, (req: AuthedRequest, res) => {
    const job = db
      .prepare(
        `SELECT j.id, j.title_fr, c.owner_user_id FROM jobs j
         JOIN companies c ON c.id = j.company_id
         WHERE j.id = ? AND j.status = 'published'`
      )
      .get(req.params.id) as { id: string; title_fr: string; owner_user_id: string } | undefined;
    if (!job) return res.status(404).json({ error: 'Published job not found.' });

    const duplicate = db
      .prepare('SELECT id FROM applications WHERE job_id = ? AND candidate_id = ?')
      .get(job.id, req.user!.id);
    if (duplicate) {
      return res.status(409).json({ error: 'You have already applied to this opportunity.' });
    }

    const schema = z.object({
      resumeId: z.string().optional().nullable(),
      coverLetter: z.string().max(4000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid application payload.' });

    let validResumeId: string | null = null;
    if (parsed.data.resumeId) {
      const ownedResume = db
        .prepare('SELECT id FROM resumes WHERE id = ? AND user_id = ?')
        .get(parsed.data.resumeId, req.user!.id) as { id: string } | undefined;
      if (!ownedResume) return res.status(403).json({ error: 'Invalid resume selection.' });
      validResumeId = ownedResume.id;
    }

    const appId = crypto.randomUUID();
    db.transaction(() => {
      db.prepare(
        `INSERT INTO applications (id, job_id, candidate_id, resume_id, cover_letter, status)
         VALUES (?, ?, ?, ?, ?, 'submitted')`
      ).run(appId, job.id, req.user!.id, validResumeId, parsed.data.coverLetter.trim());

      db.prepare(
        `INSERT INTO application_events (id, application_id, status, note, actor_user_id)
         VALUES (?, ?, 'submitted', 'Application submitted by candidate', ?)`
      ).run(crypto.randomUUID(), appId, req.user!.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'application_received', ?, ?, ?)`
      ).run(
        crypto.randomUUID(),
        job.owner_user_id,
        'New Application Received',
        `${req.user!.fullName} applied for ${job.title_fr}`,
        'employer-dashboard'
      );
    })();

    res.status(201).json({ applicationId: appId, status: 'submitted' });
  });

  // ==========================================
  // COMPANIES
  // ==========================================
  router.get('/companies', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.*, ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en,
                r.name_ar as region_ar, r.name_fr as region_fr, r.name_en as region_en,
                (SELECT COUNT(*) FROM jobs j WHERE j.company_id = c.id AND j.status = 'published') as open_jobs_count
         FROM companies c
         JOIN cities ci ON ci.id = c.city_id
         JOIN regions r ON r.id = c.region_id
         ORDER BY c.verified DESC, c.created_at DESC`
      )
      .all();
    res.json({ items: rows });
  });

  router.get('/companies/:id', (req, res) => {
    const company = db
      .prepare(
        `SELECT c.*, ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en,
                r.name_ar as region_ar, r.name_fr as region_fr, r.name_en as region_en
         FROM companies c
         JOIN cities ci ON ci.id = c.city_id
         JOIN regions r ON r.id = c.region_id
         WHERE c.id = ?`
      )
      .get(req.params.id);
    if (!company) return res.status(404).json({ error: 'Company not found' });

    const jobs = db
      .prepare(
        `SELECT j.*, ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en
         FROM jobs j JOIN cities ci ON ci.id = j.city_id
         WHERE j.company_id = ? AND j.status = 'published' ORDER BY j.created_at DESC`
      )
      .all(req.params.id);
    res.json({ company, jobs });
  });

  // ==========================================
  // ACADEMY (TRAINING)
  // ==========================================
  router.get('/training', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const freeOnly = String(req.query.freeOnly || '') === 'true';
    const conds = ["tc.status = 'published'"];
    const params: unknown[] = [];
    if (q) {
      conds.push('(LOWER(tc.title_ar) LIKE ? OR LOWER(tc.title_fr) LIKE ? OR LOWER(tc.title_en) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (freeOnly) {
      conds.push('tc.is_free = 1');
    }
    const items = db
      .prepare(
        `SELECT tc.*, tp.name as provider_name, tp.verified as provider_verified,
                ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en
         FROM training_courses tc
         JOIN training_providers tp ON tp.id = tc.provider_id
         LEFT JOIN cities ci ON ci.id = tc.city_id
         WHERE ${conds.join(' AND ')}
         ORDER BY tc.created_at DESC`
      )
      .all(...params);
    res.json({ items });
  });

  router.get('/training/:id', (req: AuthedRequest, res) => {
    const course = db
      .prepare(
        `SELECT tc.*, tp.name as provider_name, tp.verified as provider_verified, tp.description as provider_description,
                ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en
         FROM training_courses tc
         JOIN training_providers tp ON tp.id = tc.provider_id
         LEFT JOIN cities ci ON ci.id = tc.city_id
         WHERE tc.id = ?`
      )
      .get(req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found' });

    let enrollment = null;
    if (req.user) {
      enrollment = db
        .prepare('SELECT * FROM training_enrollments WHERE course_id = ? AND user_id = ?')
        .get(req.params.id, req.user.id);
    }
    res.json({ course, enrollment });
  });

  router.post('/training/:id/enroll', requireAuth, writeLimiter, (req: AuthedRequest, res) => {
    const course = db
      .prepare("SELECT id, title_fr FROM training_courses WHERE id = ? AND status = 'published'")
      .get(req.params.id) as { id: string; title_fr: string } | undefined;
    if (!course) return res.status(404).json({ error: 'Course not found' });

    const existing = db
      .prepare('SELECT id FROM training_enrollments WHERE course_id = ? AND user_id = ?')
      .get(course.id, req.user!.id);
    if (existing) return res.status(409).json({ error: 'Already enrolled or requested.' });

    const motivation = String(req.body?.motivation || '').slice(0, 1000);
    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO training_enrollments (id, course_id, user_id, motivation, status)
       VALUES (?, ?, ?, ?, 'requested')`
    ).run(id, course.id, req.user!.id, motivation);

    res.status(201).json({ id, status: 'requested' });
  });

  // ==========================================
  // FORSSATI GIG
  // ==========================================
  router.get('/gigs', (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const cityId = String(req.query.cityId || '').trim();
    const conds = ["g.status IN ('open', 'in_progress')"];
    const params: unknown[] = [];
    if (q) {
      conds.push('(LOWER(g.title_ar) LIKE ? OR LOWER(g.title_fr) LIKE ? OR LOWER(g.title_en) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`, `%${q}%`);
    }
    if (cityId) {
      conds.push('g.city_id = ?');
      params.push(cityId);
    }
    const items = db
      .prepare(
        `SELECT g.*, p.full_name as poster_name, ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en,
                (SELECT COUNT(*) FROM gig_applications ga WHERE ga.task_id = g.id) as applicants_count
         FROM gig_tasks g
         JOIN profiles p ON p.id = g.poster_id
         JOIN cities ci ON ci.id = g.city_id
         WHERE ${conds.join(' AND ')}
         ORDER BY g.created_at DESC`
      )
      .all(...params);
    res.json({ items });
  });

  router.post('/gigs', requireAuth, writeLimiter, (req: AuthedRequest, res) => {
    const schema = z.object({
      title: z.string().min(4).max(150),
      description: z.string().min(10).max(2000),
      category: z.string().min(2).max(80),
      cityId: z.string().min(2),
      budgetMad: z.number().int().min(50).max(500000),
      durationLabel: z.string().min(2).max(50),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid gig task input.' });

    const id = crypto.randomUUID();
    const d = parsed.data;
    db.prepare(
      `INSERT INTO gig_tasks (id, poster_id, category, city_id, title_ar, title_fr, title_en, description_ar, description_fr, description_en, budget_mad, duration_label, status, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 0)`
    ).run(id, req.user!.id, d.category, d.cityId, d.title, d.title, d.title, d.description, d.description, d.description, d.budgetMad, d.durationLabel);
    res.status(201).json({ id });
  });

  router.post('/gigs/:id/apply', requireAuth, writeLimiter, (req: AuthedRequest, res) => {
    const task = db.prepare("SELECT id, poster_id, title_fr FROM gig_tasks WHERE id = ? AND status = 'open'").get(req.params.id) as
      | { id: string; poster_id: string; title_fr: string }
      | undefined;
    if (!task) return res.status(404).json({ error: 'Open gig task not found.' });

    const dup = db.prepare('SELECT id FROM gig_applications WHERE task_id = ? AND applicant_id = ?').get(task.id, req.user!.id);
    if (dup) return res.status(409).json({ error: 'Already applied to this task.' });

    const proposal = String(req.body?.proposal || '').trim();
    const proposedBudget = req.body?.proposedBudgetMad ? Number(req.body.proposedBudgetMad) : null;
    if (proposal.length < 10) return res.status(400).json({ error: 'Please include a short proposal (at least 10 characters).' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO gig_applications (id, task_id, applicant_id, proposal, proposed_budget_mad)
       VALUES (?, ?, ?, ?, ?)`
    ).run(id, task.id, req.user!.id, proposal, proposedBudget);

    db.prepare(
      `INSERT INTO notifications (id, user_id, type, title, body, link)
       VALUES (?, ?, 'gig_application', ?, ?, 'gigs')`
    ).run(crypto.randomUUID(), task.poster_id, 'New Gig Proposal', `${req.user!.fullName} submitted a proposal for ${task.title_fr}`);

    res.status(201).json({ id, status: 'pending' });
  });

  router.get('/gigs/:id/reviews', (req, res) => {
    const items = db
      .prepare(
        `SELECT gr.*, p.full_name as reviewer_name
         FROM gig_reviews gr JOIN profiles p ON p.id = gr.reviewer_id
         WHERE gr.task_id = ? ORDER BY gr.created_at DESC`
      )
      .all(req.params.id);
    res.json({ items });
  });

  router.post('/gigs/:id/reviews', requireAuth, writeLimiter, (req: AuthedRequest, res) => {
    const schema = z.object({ rating: z.number().int().min(1).max(5), comment: z.string().min(4).max(800) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid review.' });

    const id = crypto.randomUUID();
    db.prepare('INSERT INTO gig_reviews (id, task_id, reviewer_id, rating, comment) VALUES (?, ?, ?, ?, ?)').run(
      id,
      req.params.id,
      req.user!.id,
      parsed.data.rating,
      parsed.data.comment
    );
    res.status(201).json({ id });
  });

  // ==========================================
  // REPORTS & SUPPORT
  // ==========================================
  router.post('/reports', writeLimiter, (req: AuthedRequest, res) => {
    const schema = z.object({
      targetType: z.enum(['job', 'company', 'gig', 'user', 'course']),
      targetId: z.string().min(2),
      reason: z.string().min(3).max(120),
      details: z.string().max(2000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid report data.' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO reports (id, reporter_user_id, target_type, target_id, reason, details, status)
       VALUES (?, ?, ?, ?, ?, ?, 'open')`
    ).run(id, req.user?.id ?? null, parsed.data.targetType, parsed.data.targetId, parsed.data.reason, parsed.data.details);

    res.status(201).json({ id, status: 'open' });
  });

  router.post('/contact', writeLimiter, async (req: AuthedRequest, res) => {
    const schema = z.object({
      email: z.string().email(),
      subject: z.string().min(3).max(150),
      message: z.string().min(10).max(3000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Please complete all fields validly.' });

    const id = crypto.randomUUID();
    db.prepare(
      `INSERT INTO support_tickets (id, user_id, email, subject, message, status)
       VALUES (?, ?, ?, ?, ?, 'open')`
    ).run(id, req.user?.id ?? null, parsed.data.email.trim(), parsed.data.subject.trim(), parsed.data.message.trim());

    const emailResult = await sendOptionalEmailNotification({
      to: parsed.data.email.trim(),
      subject: `[FORSSATI Support #${id.slice(0, 8)}] ${parsed.data.subject.trim()}`,
      text: 'Thank you for contacting FORSSATI Support. Our team has logged your request.',
    });

    res.status(201).json({ id, status: 'open', emailDispatched: emailResult.sent });
  });

  // ==========================================
  // CANDIDATE DASHBOARD & PRIVATE CV ROUTES
  // ==========================================
  router.get('/candidate/dashboard', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    const uid = req.user!.id;
    let cp = db.prepare('SELECT * FROM candidate_profiles WHERE user_id = ?').get(uid) as Record<string, unknown> | undefined;
    if (!cp) {
      db.prepare('INSERT INTO candidate_profiles (user_id, region_id, city_id) VALUES (?, ?, ?)').run(
        uid,
        'reg-casa-settat',
        'city-casablanca'
      );
      cp = db.prepare('SELECT * FROM candidate_profiles WHERE user_id = ?').get(uid) as Record<string, unknown>;
    }

    const skills = (db.prepare('SELECT skill_name FROM candidate_skills WHERE user_id = ?').all(uid) as Array<{ skill_name: string }>).map(
      (s) => s.skill_name
    );
    const education = db
      .prepare('SELECT id, institution, degree, field_of_study as fieldOfStudy, start_year as startYear, end_year as endYear FROM education WHERE user_id = ? ORDER BY start_year DESC')
      .all(uid);
    const experiences = db
      .prepare('SELECT id, company_name as companyName, role_title as roleTitle, start_date as startDate, end_date as endDate, description FROM experiences WHERE user_id = ? ORDER BY start_date DESC')
      .all(uid);
    const resumes = db
      .prepare('SELECT id, original_name as originalName, mime_type as mimeType, size_bytes as sizeBytes, is_default as isDefault, created_at as createdAt FROM resumes WHERE user_id = ? ORDER BY created_at DESC')
      .all(uid);

    const certificates = db
      .prepare(
        `SELECT te.id, tc.title_fr as title, tp.name as issuer, te.certificate_issued_at as issuedAt, tp.verified as verifiedProvider, te.certificate_code as certificateCode
         FROM training_enrollments te
         JOIN training_courses tc ON tc.id = te.course_id
         JOIN training_providers tp ON tp.id = tc.provider_id
         WHERE te.user_id = ? AND te.certificate_code IS NOT NULL`
      )
      .all(uid);

    const applications = (
      db
        .prepare(
          `SELECT a.id, a.job_id as jobId, a.status, a.is_shortlisted as isShortlisted, a.employer_note as employerNote,
                  a.cover_letter as coverLetter, a.created_at as createdAt, a.updated_at as updatedAt,
                  j.title_ar as titleAr, j.title_fr as titleFr, j.title_en as titleEn, j.contract_type as contractType,
                  c.name as companyName
           FROM applications a
           JOIN jobs j ON j.id = a.job_id
           JOIN companies c ON c.id = j.company_id
           WHERE a.candidate_id = ?
           ORDER BY a.created_at DESC`
        )
        .all(uid) as Array<Record<string, unknown>>
    ).map((app) => {
        const events = db
          .prepare('SELECT id, status, note, created_at as createdAt FROM application_events WHERE application_id = ? ORDER BY created_at ASC')
          .all(app.id);
        return { ...app, events };
      });

    const interviews = db
      .prepare(
        `SELECT i.*, j.title_fr as jobTitleFr, j.title_ar as jobTitleAr, j.title_en as jobTitleEn, c.name as companyName
         FROM interviews i
         JOIN applications a ON a.id = i.application_id
         JOIN jobs j ON j.id = a.job_id
         JOIN companies c ON c.id = j.company_id
         WHERE a.candidate_id = ?
         ORDER BY i.scheduled_at ASC`
      )
      .all(uid);

    const savedJobs = db
      .prepare(
        `SELECT j.id, j.title_ar as titleAr, j.title_fr as titleFr, j.title_en as titleEn,
                j.contract_type as contractType, c.name as companyName, ci.name_fr as cityFr, ci.name_ar as cityAr, ci.name_en as cityEn
         FROM saved_jobs sj
         JOIN jobs j ON j.id = sj.job_id
         JOIN companies c ON c.id = j.company_id
         JOIN cities ci ON ci.id = j.city_id
         WHERE sj.user_id = ?
         ORDER BY sj.created_at DESC`
      )
      .all(uid);

    const enrollments = db
      .prepare(
        `SELECT te.*, tc.title_ar as titleAr, tc.title_fr as titleFr, tc.title_en as titleEn, tp.name as providerName
         FROM training_enrollments te
         JOIN training_courses tc ON tc.id = te.course_id
         JOIN training_providers tp ON tp.id = tc.provider_id
         WHERE te.user_id = ?
         ORDER BY te.created_at DESC`
      )
      .all(uid);

    const notifications = db
      .prepare('SELECT id, type, title, body, link, is_read as isRead, created_at as createdAt FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30')
      .all(uid);

    const languages = JSON.parse(String(cp.languages_json || '[]')) as string[];
    const completion = calculateCandidateProfileCompletion({
      headline: String(cp.headline || ''),
      bio: String(cp.bio || ''),
      cityId: String(cp.city_id || ''),
      skillsCount: skills.length,
      educationCount: education.length,
      experienceCount: experiences.length,
      resumesCount: resumes.length,
      languagesCount: languages.length,
    });

    // Transparent job recommendations
    const publishedJobs = db
      .prepare(
        `SELECT j.*, c.name as company_name, ci.name_ar as city_ar, ci.name_fr as city_fr, ci.name_en as city_en
         FROM jobs j JOIN companies c ON c.id = j.company_id JOIN cities ci ON ci.id = j.city_id
         WHERE j.status = 'published'`
      )
      .all() as Array<Record<string, unknown>>;

    const recommended = publishedJobs
      .map((j) => {
        const jSkills = (db.prepare('SELECT skill_name FROM job_skills WHERE job_id = ?').all(j.id) as Array<{ skill_name: string }>).map(
          (s) => s.skill_name
        );
        const match = computeTransparentJobMatch(
          {
            skills,
            cityId: String(cp!.city_id || ''),
            regionId: String(cp!.region_id || ''),
            yearsExperience: Number(cp!.years_experience || 0),
            preferredContract: (cp!.preferred_contract as ContractType | '') || '',
            openToRemote: Boolean(cp!.open_to_remote),
          },
          {
            skills: jSkills,
            cityId: String(j.city_id),
            regionId: String(j.region_id),
            isRemote: Boolean(j.is_remote),
            contractType: j.contract_type as ContractType,
            experienceYearsMin: Number(j.experience_years_min || 0),
          }
        );
        return {
          id: j.id,
          titleAr: j.title_ar,
          titleFr: j.title_fr,
          titleEn: j.title_en,
          companyName: j.company_name,
          cityNames: { ar: j.city_ar, fr: j.city_fr, en: j.city_en },
          contractType: j.contract_type,
          match,
        };
      })
      .sort((a, b) => b.match.score - a.match.score)
      .slice(0, 5);

    res.json({
      profile: {
        userId: uid,
        fullName: req.user!.fullName,
        headline: cp.headline,
        bio: cp.bio,
        regionId: cp.region_id || '',
        cityId: cp.city_id || '',
        yearsExperience: cp.years_experience,
        preferredContract: cp.preferred_contract,
        openToRemote: Boolean(cp.open_to_remote),
        languages,
        portfolioUrl: cp.portfolio_url,
        visibilityMode: cp.visibility_mode,
        skills,
        education,
        experiences,
        resumes,
        certificates,
      },
      completion,
      applications,
      interviews,
      savedJobs,
      enrollments,
      notifications,
      recommended,
    });
  });

  router.put('/candidate/profile', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    const schema = z.object({
      fullName: z.string().min(2).max(120).optional(),
      headline: z.string().max(160).default(''),
      bio: z.string().max(2500).default(''),
      regionId: z.string().optional().nullable(),
      cityId: z.string().optional().nullable(),
      yearsExperience: z.number().int().min(0).max(60).default(0),
      preferredContract: z.string().max(40).default(''),
      openToRemote: z.boolean().default(true),
      languages: z.array(z.string().max(40)).max(10).default([]),
      portfolioUrl: z.string().max(300).default(''),
      visibilityMode: z.enum(['public', 'applied_only', 'hidden']).default('public'),
      skills: z.array(z.string().max(60)).max(30).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid profile fields.' });

    const d = parsed.data;
    if (!isSafeHttpUrl(d.portfolioUrl)) {
      return res.status(400).json({ error: 'Portfolio URL must use http:// or https://' });
    }

    db.transaction(() => {
      if (d.fullName) {
        db.prepare("UPDATE profiles SET full_name = ?, updated_at = datetime('now') WHERE id = ?").run(
          d.fullName.trim(),
          req.user!.id
        );
      }
      db.prepare(
        `UPDATE candidate_profiles
         SET headline = ?, bio = ?, region_id = ?, city_id = ?, years_experience = ?,
             preferred_contract = ?, open_to_remote = ?, languages_json = ?,
             portfolio_url = ?, visibility_mode = ?, updated_at = datetime('now')
         WHERE user_id = ?`
      ).run(
        d.headline.trim(),
        d.bio.trim(),
        d.regionId || null,
        d.cityId || null,
        d.yearsExperience,
        d.preferredContract,
        d.openToRemote ? 1 : 0,
        JSON.stringify(d.languages),
        d.portfolioUrl.trim(),
        d.visibilityMode,
        req.user!.id
      );

      if (d.skills) {
        db.prepare('DELETE FROM candidate_skills WHERE user_id = ?').run(req.user!.id);
        const ins = db.prepare('INSERT OR IGNORE INTO candidate_skills (user_id, skill_name) VALUES (?, ?)');
        for (const s of d.skills) {
          if (s.trim()) ins.run(req.user!.id, s.trim());
        }
      }
    })();

    res.json({ ok: true });
  });

  router.post('/candidate/education', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    const schema = z.object({
      institution: z.string().min(2).max(140),
      degree: z.string().min(2).max(120),
      fieldOfStudy: z.string().min(2).max(120),
      startYear: z.number().int().min(1960).max(2035),
      endYear: z.number().int().min(1960).max(2035).optional().nullable(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid education entry.' });

    const id = crypto.randomUUID();
    const d = parsed.data;
    db.prepare(
      `INSERT INTO education (id, user_id, institution, degree, field_of_study, start_year, end_year)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user!.id, d.institution.trim(), d.degree.trim(), d.fieldOfStudy.trim(), d.startYear, d.endYear ?? null);
    res.status(201).json({ id });
  });

  router.delete('/candidate/education/:id', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM education WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  router.post('/candidate/experience', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    const schema = z.object({
      companyName: z.string().min(2).max(140),
      roleTitle: z.string().min(2).max(140),
      startDate: z.string().min(4).max(30),
      endDate: z.string().max(30).optional().nullable(),
      description: z.string().max(1500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid experience entry.' });

    const id = crypto.randomUUID();
    const d = parsed.data;
    db.prepare(
      `INSERT INTO experiences (id, user_id, company_name, role_title, start_date, end_date, description)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, req.user!.id, d.companyName.trim(), d.roleTitle.trim(), d.startDate.trim(), d.endDate ?? null, d.description.trim());
    res.status(201).json({ id });
  });

  router.delete('/candidate/experience/:id', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    db.prepare('DELETE FROM experiences WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    res.json({ ok: true });
  });

  router.post(
    '/candidate/resumes',
    requirePermission('manage_candidate_profile'),
    upload.single('file'),
    (req: AuthedRequest, res) => {
      if (!req.file) {
        return res.status(400).json({ error: 'No CV file uploaded.' });
      }
      const validation = validateResumeUploadMeta({
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
        headerBytes: req.file.buffer.subarray(0, 8),
      });
      if (!validation.valid) {
        return res.status(400).json({ error: validation.reason });
      }

      const ext = req.file.originalname.toLowerCase().endsWith('.docx') ? '.docx' : '.pdf';
      const storageFilename = `${crypto.randomUUID()}${ext}`;
      const targetPath = path.resolve(UPLOAD_BASE_DIR, storageFilename);
      if (!targetPath.startsWith(UPLOAD_BASE_DIR + path.sep)) {
        return res.status(400).json({ error: 'Invalid storage path.' });
      }
      fs.writeFileSync(targetPath, req.file.buffer);

      const resumeId = crypto.randomUUID();
      db.prepare(
        `INSERT INTO resumes (id, user_id, storage_filename, original_name, mime_type, size_bytes, is_default)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      ).run(resumeId, req.user!.id, storageFilename, req.file.originalname, req.file.mimetype, req.file.size);

      res.status(201).json({
        id: resumeId,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        sizeBytes: req.file.size,
      });
    }
  );

  router.get('/resumes/:id/download', requireAuth, (req: AuthedRequest, res) => {
    const resume = db.prepare('SELECT * FROM resumes WHERE id = ?').get(req.params.id) as
      | {
          id: string;
          user_id: string;
          storage_filename: string;
          original_name: string;
          mime_type: string;
        }
      | undefined;

    if (!resume) return res.status(404).json({ error: 'Resume not found.' });

    let hasAppliedToEmployerCompany = false;
    if (req.user!.companyId) {
      const appCheck = db
        .prepare(
          `SELECT 1 FROM applications a
           JOIN jobs j ON j.id = a.job_id
           WHERE a.candidate_id = ? AND j.company_id = ? LIMIT 1`
        )
        .get(resume.user_id, req.user!.companyId);
      hasAppliedToEmployerCompany = Boolean(appCheck);
    }

    const allowed = canAccessPrivateResume({
      requesterId: req.user!.id,
      requesterRoles: req.user!.roles,
      resumeOwnerId: resume.user_id,
      hasAppliedToEmployerCompany,
    });
    if (!allowed) {
      return res.status(403).json({ error: 'Access denied to private CV.' });
    }

    const filePath = path.resolve(UPLOAD_BASE_DIR, resume.storage_filename);
    if (!filePath.startsWith(UPLOAD_BASE_DIR + path.sep) || !fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'CV file unavailable.' });
    }
    res.setHeader('Content-Type', resume.mime_type);
    res.setHeader('Content-Disposition', `attachment; filename="${path.basename(resume.original_name).replace(/"/g, '')}"`);
    fs.createReadStream(filePath).pipe(res);
  });

  router.delete('/candidate/resumes/:id', requirePermission('manage_candidate_profile'), (req: AuthedRequest, res) => {
    const resume = db.prepare('SELECT storage_filename FROM resumes WHERE id = ? AND user_id = ?').get(req.params.id, req.user!.id) as
      | { storage_filename: string }
      | undefined;
    if (resume) {
      const filePath = path.resolve(UPLOAD_BASE_DIR, resume.storage_filename);
      if (filePath.startsWith(UPLOAD_BASE_DIR + path.sep) && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
      db.prepare('DELETE FROM resumes WHERE id = ? AND user_id = ?').run(req.params.id, req.user!.id);
    }
    res.json({ ok: true });
  });

  router.post('/candidate/applications/:id/withdraw', requirePermission('apply_job'), (req: AuthedRequest, res) => {
    const app = db
      .prepare('SELECT id, status FROM applications WHERE id = ? AND candidate_id = ?')
      .get(req.params.id, req.user!.id) as { id: string; status: string } | undefined;
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    if (app.status === 'withdrawn') return res.status(400).json({ error: 'Already withdrawn.' });

    db.transaction(() => {
      db.prepare("UPDATE applications SET status = 'withdrawn', updated_at = datetime('now') WHERE id = ?").run(app.id);
      db.prepare(
        `INSERT INTO application_events (id, application_id, status, note, actor_user_id)
         VALUES (?, ?, 'withdrawn', 'Withdrawn by candidate', ?)`
      ).run(crypto.randomUUID(), app.id, req.user!.id);
    })();
    res.json({ ok: true, status: 'withdrawn' });
  });

  router.post('/candidate/notifications/read', requireAuth, (req: AuthedRequest, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user!.id);
    res.json({ ok: true });
  });

  router.post('/candidate/request-deletion', requireAuth, (req: AuthedRequest, res) => {
    db.transaction(() => {
      db.prepare("UPDATE profiles SET deletion_requested_at = datetime('now'), is_active = 0 WHERE id = ?").run(req.user!.id);
      db.prepare("UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ?").run(req.user!.id);
      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: 'ACCOUNT_DELETION_REQUESTED',
        targetType: 'profile',
        targetId: req.user!.id,
      });
    })();
    res.json({ ok: true });
  });

  // ==========================================
  // EMPLOYER DASHBOARD
  // ==========================================
  router.get('/employer/dashboard', requirePermission('publish_job'), (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    if (!companyId) return res.status(404).json({ error: 'No company associated with account.' });

    const company = db.prepare('SELECT * FROM companies WHERE id = ?').get(companyId);
    const verifications = db
      .prepare('SELECT * FROM company_verifications WHERE company_id = ? ORDER BY created_at DESC')
      .all(companyId);
    const teamMembers = db
      .prepare(
        `SELECT cm.member_role as memberRole, p.id, p.full_name as fullName, p.email
         FROM company_members cm JOIN profiles p ON p.id = cm.user_id WHERE cm.company_id = ?`
      )
      .all(companyId);
    const jobs = db
      .prepare(
        `SELECT j.*, ci.name_fr as cityFr, ci.name_ar as cityAr, ci.name_en as cityEn,
                (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id) as applicationsCount
         FROM jobs j JOIN cities ci ON ci.id = j.city_id
         WHERE j.company_id = ? ORDER BY j.created_at DESC`
      )
      .all(companyId);

    const applications = db
      .prepare(
        `SELECT a.*, j.title_fr as jobTitleFr, j.title_ar as jobTitleAr, j.title_en as jobTitleEn,
                p.full_name as candidateName, p.email as candidateEmail, cp.headline as candidateHeadline,
                r.original_name as resumeName
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN profiles p ON p.id = a.candidate_id
         LEFT JOIN candidate_profiles cp ON cp.user_id = a.candidate_id
         LEFT JOIN resumes r ON r.id = a.resume_id
         WHERE j.company_id = ?
         ORDER BY a.created_at DESC`
      )
      .all(companyId);

    const notifications = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(req.user!.id);

    res.json({ company, verifications, teamMembers, jobs, applications, notifications });
  });

  router.put('/employer/company', requirePermission('manage_company'), (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    if (!companyId) return res.status(404).json({ error: 'No company found.' });

    const schema = z.object({
      name: z.string().min(2).max(140),
      sector: z.string().min(2).max(100),
      regionId: z.string().min(2),
      cityId: z.string().min(2),
      website: z.string().max(200).optional().nullable(),
      employeeCount: z.string().max(40).optional().nullable(),
      descriptionAr: z.string().max(2000).default(''),
      descriptionFr: z.string().max(2000).default(''),
      descriptionEn: z.string().max(2000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid company profile.' });

    const d = parsed.data;
    if (d.website && !isSafeHttpUrl(d.website)) {
      return res.status(400).json({ error: 'Website must use http:// or https://' });
    }

    db.prepare(
      `UPDATE companies
       SET name = ?, sector = ?, region_id = ?, city_id = ?, website = ?, employee_count = ?,
           description_ar = ?, description_fr = ?, description_en = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      d.name.trim(),
      d.sector.trim(),
      d.regionId,
      d.cityId,
      d.website?.trim() || null,
      d.employeeCount || null,
      d.descriptionAr,
      d.descriptionFr,
      d.descriptionEn,
      companyId
    );
    res.json({ ok: true });
  });

  router.post('/employer/verification', requirePermission('manage_company'), (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    if (!companyId) return res.status(404).json({ error: 'No company found.' });

    const schema = z.object({
      iceNumber: z.string().min(6).max(40),
      rcNumber: z.string().min(3).max(40),
      notes: z.string().max(1000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Valid ICE and RC numbers are required.' });

    const id = crypto.randomUUID();
    db.transaction(() => {
      db.prepare(
        `INSERT INTO company_verifications (id, company_id, submitted_by, ice_number, rc_number, notes, status)
         VALUES (?, ?, ?, ?, ?, ?, 'pending')`
      ).run(id, companyId, req.user!.id, parsed.data.iceNumber.trim(), parsed.data.rcNumber.trim(), parsed.data.notes.trim());

      db.prepare(
        `UPDATE companies SET ice_number = ?, rc_number = ?, verification_status = 'pending', verified = 0, updated_at = datetime('now') WHERE id = ?`
      ).run(parsed.data.iceNumber.trim(), parsed.data.rcNumber.trim(), companyId);

      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: 'COMPANY_VERIFICATION_SUBMITTED',
        targetType: 'company',
        targetId: companyId,
      });
    })();

    res.status(201).json({ id, status: 'pending' });
  });

  router.post('/employer/jobs', requirePermission('publish_job'), writeLimiter, (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    if (!companyId) return res.status(404).json({ error: 'No company found.' });

    const schema = z.object({
      titleAr: z.string().min(3).max(160),
      titleFr: z.string().min(3).max(160),
      titleEn: z.string().min(3).max(160),
      descriptionAr: z.string().min(10).max(5000),
      descriptionFr: z.string().min(10).max(5000),
      descriptionEn: z.string().min(10).max(5000),
      categoryId: z.string().min(2),
      regionId: z.string().min(2),
      cityId: z.string().min(2),
      contractType: z.enum(['full_time', 'part_time', 'temporary', 'seasonal', 'internship', 'remote', 'public_sector']),
      sectorType: z.enum(['private', 'public']).default('private'),
      isRemote: z.boolean().default(false),
      experienceYearsMin: z.number().int().min(0).max(30).default(0),
      salaryMinMad: z.number().int().min(0).max(500000).optional().nullable(),
      salaryMaxMad: z.number().int().min(0).max(500000).optional().nullable(),
      expiresAt: z.string().min(8),
      skills: z.array(z.string().max(60)).max(20).default([]),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid job listing data.' });

    const modSetting = db.prepare("SELECT value FROM platform_settings WHERE key = 'require_job_moderation'").get() as
      | { value: string }
      | undefined;
    const initialStatus = modSetting?.value === 'false' ? 'published' : 'pending_moderation';

    const jobId = crypto.randomUUID();
    const d = parsed.data;
    db.transaction(() => {
      db.prepare(
        `INSERT INTO jobs (id, company_id, category_id, region_id, city_id, title_ar, title_fr, title_en,
                           description_ar, description_fr, description_en, contract_type, sector_type,
                           is_remote, experience_years_min, salary_min_mad, salary_max_mad, status, expires_at, is_demo)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(
        jobId,
        companyId,
        d.categoryId,
        d.regionId,
        d.cityId,
        d.titleAr.trim(),
        d.titleFr.trim(),
        d.titleEn.trim(),
        d.descriptionAr.trim(),
        d.descriptionFr.trim(),
        d.descriptionEn.trim(),
        d.contractType,
        d.sectorType,
        d.isRemote ? 1 : 0,
        d.experienceYearsMin,
        d.salaryMinMad ?? null,
        d.salaryMaxMad ?? null,
        initialStatus,
        d.expiresAt
      );

      const insSkill = db.prepare('INSERT OR IGNORE INTO job_skills (job_id, skill_name) VALUES (?, ?)');
      for (const s of d.skills) {
        if (s.trim()) insSkill.run(jobId, s.trim());
      }

      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: 'JOB_CREATED',
        targetType: 'job',
        targetId: jobId,
        metadata: { status: initialStatus },
      });
    })();

    res.status(201).json({ id: jobId, status: initialStatus });
  });

  router.post('/employer/jobs/:id/expire', requirePermission('publish_job'), (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    const job = db.prepare('SELECT id FROM jobs WHERE id = ? AND company_id = ?').get(req.params.id, companyId);
    if (!job) return res.status(404).json({ error: 'Job not found for your company.' });
    db.prepare("UPDATE jobs SET status = 'expired', updated_at = datetime('now') WHERE id = ?").run(req.params.id);
    res.json({ ok: true, status: 'expired' });
  });

  router.post('/employer/applications/:id/status', requirePermission('publish_job'), (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    const app = db
      .prepare(
        `SELECT a.id, a.candidate_id, j.title_fr FROM applications a
         JOIN jobs j ON j.id = a.job_id
         WHERE a.id = ? AND j.company_id = ?`
      )
      .get(req.params.id, companyId) as { id: string; candidate_id: string; title_fr: string } | undefined;
    if (!app) return res.status(404).json({ error: 'Application not found.' });

    const schema = z.object({
      status: z.enum(['under_review', 'shortlisted', 'interview_scheduled', 'offer_extended', 'rejected']),
      note: z.string().max(1000).default(''),
      isShortlisted: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid status update.' });

    db.transaction(() => {
      db.prepare(
        `UPDATE applications
         SET status = ?, is_shortlisted = COALESCE(?, is_shortlisted), employer_note = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        parsed.data.status,
        parsed.data.isShortlisted !== undefined ? (parsed.data.isShortlisted ? 1 : 0) : null,
        parsed.data.note,
        app.id
      );

      db.prepare(
        `INSERT INTO application_events (id, application_id, status, note, actor_user_id)
         VALUES (?, ?, ?, ?, ?)`
      ).run(crypto.randomUUID(), app.id, parsed.data.status, parsed.data.note || `Updated to ${parsed.data.status}`, req.user!.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'application_status', ?, ?, 'candidate-dashboard')`
      ).run(
        crypto.randomUUID(),
        app.candidate_id,
        'Application Status Updated',
        `Your application for ${app.title_fr} is now: ${parsed.data.status}`
      );
    })();

    res.json({ ok: true });
  });

  router.post('/employer/applications/:id/interview', requirePermission('publish_job'), async (req: AuthedRequest, res) => {
    const companyId = req.user!.companyId;
    const app = db
      .prepare(
        `SELECT a.id, a.candidate_id, j.title_fr, p.email as candidate_email, p.phone as candidate_phone
         FROM applications a
         JOIN jobs j ON j.id = a.job_id
         JOIN profiles p ON p.id = a.candidate_id
         WHERE a.id = ? AND j.company_id = ?`
      )
      .get(req.params.id, companyId) as
      | { id: string; candidate_id: string; title_fr: string; candidate_email: string; candidate_phone: string | null }
      | undefined;
    if (!app) return res.status(404).json({ error: 'Application not found.' });

    const schema = z.object({
      scheduledAt: z.string().min(8),
      mode: z.enum(['video', 'in_person', 'phone']).default('video'),
      locationOrLink: z.string().min(3).max(300),
      notes: z.string().max(1000).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid interview details.' });

    const interviewId = crypto.randomUUID();
    db.transaction(() => {
      db.prepare(
        `INSERT INTO interviews (id, application_id, scheduled_at, mode, location_or_link, notes)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(interviewId, app.id, parsed.data.scheduledAt, parsed.data.mode, parsed.data.locationOrLink, parsed.data.notes);

      db.prepare("UPDATE applications SET status = 'interview_scheduled', updated_at = datetime('now') WHERE id = ?").run(app.id);
      db.prepare(
        `INSERT INTO application_events (id, application_id, status, note, actor_user_id)
         VALUES (?, ?, 'interview_scheduled', ?, ?)`
      ).run(crypto.randomUUID(), app.id, `Interview scheduled (${parsed.data.mode}) on ${parsed.data.scheduledAt}`, req.user!.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'interview_scheduled', ?, ?, 'candidate-dashboard')`
      ).run(
        crypto.randomUUID(),
        app.candidate_id,
        'Interview Scheduled',
        `Interview scheduled for ${app.title_fr} on ${parsed.data.scheduledAt}`
      );
    })();

    await Promise.all([
      sendOptionalEmailNotification({
        to: app.candidate_email,
        subject: `FORSSATI Interview Scheduled — ${app.title_fr}`,
        text: `Your interview for ${app.title_fr} is scheduled for ${parsed.data.scheduledAt} (${parsed.data.mode}).`,
      }),
      app.candidate_phone
        ? sendOptionalWhatsAppNotification({
            toPhoneE164: app.candidate_phone,
            bodyText: `FORSSATI: Interview scheduled for ${app.title_fr} on ${parsed.data.scheduledAt}.`,
          })
        : Promise.resolve(null),
    ]);

    res.status(201).json({ id: interviewId });
  });

  router.get('/employer/candidates', requirePermission('search_public_candidates'), (req, res) => {
    const q = String(req.query.q || '').trim().toLowerCase();
    const conds = ["cp.visibility_mode = 'public'", 'p.is_active = 1'];
    const params: unknown[] = [];
    if (q) {
      conds.push('(LOWER(cp.headline) LIKE ? OR LOWER(p.full_name) LIKE ?)');
      params.push(`%${q}%`, `%${q}%`);
    }
    const items = (
      db
        .prepare(
          `SELECT cp.user_id as userId, p.full_name as fullName, cp.headline, cp.years_experience as yearsExperience,
                  cp.open_to_remote as openToRemote, ci.name_ar as cityAr, ci.name_fr as cityFr, ci.name_en as cityEn
           FROM candidate_profiles cp
           JOIN profiles p ON p.id = cp.user_id
           LEFT JOIN cities ci ON ci.id = cp.city_id
           WHERE ${conds.join(' AND ')}
           LIMIT 30`
        )
        .all(...params) as Array<Record<string, unknown>>
    ).map((c) => {
        const skills = (
          db.prepare('SELECT skill_name FROM candidate_skills WHERE user_id = ?').all(c.userId) as Array<{ skill_name: string }>
        ).map((s) => s.skill_name);
        return { ...c, skills };
      });
    res.json({ items });
  });

  // ==========================================
  // TRAINING PROVIDER DASHBOARD
  // ==========================================
  router.get('/provider/dashboard', requirePermission('manage_training'), (req: AuthedRequest, res) => {
    const providerId = req.user!.providerId;
    if (!providerId) return res.status(404).json({ error: 'Provider profile not found.' });

    const provider = db.prepare('SELECT * FROM training_providers WHERE id = ?').get(providerId);
    const courses = db
      .prepare('SELECT * FROM training_courses WHERE provider_id = ? ORDER BY created_at DESC')
      .all(providerId);
    const enrollments = db
      .prepare(
        `SELECT te.*, tc.title_fr as courseTitleFr, tc.title_ar as courseTitleAr, p.full_name as studentName, p.email as studentEmail
         FROM training_enrollments te
         JOIN training_courses tc ON tc.id = te.course_id
         JOIN profiles p ON p.id = te.user_id
         WHERE tc.provider_id = ?
         ORDER BY te.created_at DESC`
      )
      .all(providerId);
    res.json({ provider, courses, enrollments });
  });

  router.post('/provider/courses', requirePermission('manage_training'), (req: AuthedRequest, res) => {
    const providerId = req.user!.providerId;
    if (!providerId) return res.status(404).json({ error: 'Provider profile not found.' });

    const schema = z.object({
      title: z.string().min(3).max(150),
      description: z.string().min(10).max(2000),
      category: z.string().min(2).max(80),
      cityId: z.string().optional().nullable(),
      deliveryMode: z.enum(['online', 'in_person', 'hybrid']).default('online'),
      isFree: z.boolean().default(true),
      priceMad: z.number().int().min(0).max(100000).default(0),
      durationWeeks: z.number().int().min(1).max(104).default(4),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid course input.' });

    const provider = db.prepare('SELECT verified FROM training_providers WHERE id = ?').get(providerId) as { verified: number };
    const id = crypto.randomUUID();
    const d = parsed.data;
    db.prepare(
      `INSERT INTO training_courses (id, provider_id, category, city_id, delivery_mode, title_ar, title_fr, title_en,
                                     description_ar, description_fr, description_en, is_free, price_mad, duration_weeks,
                                     issues_certificate, status, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', 0)`
    ).run(
      id,
      providerId,
      d.category,
      d.cityId || null,
      d.deliveryMode,
      d.title,
      d.title,
      d.title,
      d.description,
      d.description,
      d.description,
      d.isFree ? 1 : 0,
      d.isFree ? 0 : d.priceMad,
      d.durationWeeks,
      provider.verified ? 1 : 0
    );
    res.status(201).json({ id });
  });

  router.post('/provider/enrollments/:id/certificate', requirePermission('issue_verified_certificate'), (req: AuthedRequest, res) => {
    const providerId = req.user!.providerId;
    const provider = db.prepare('SELECT verified FROM training_providers WHERE id = ?').get(providerId) as
      | { verified: number }
      | undefined;
    if (!provider || !provider.verified) {
      return res.status(403).json({ error: 'Only admin-verified training providers can issue certificates.' });
    }
    const enrollment = db
      .prepare(
        `SELECT te.id, te.user_id, tc.title_fr FROM training_enrollments te
         JOIN training_courses tc ON tc.id = te.course_id
         WHERE te.id = ? AND tc.provider_id = ?`
      )
      .get(req.params.id, providerId) as { id: string; user_id: string; title_fr: string } | undefined;
    if (!enrollment) return res.status(404).json({ error: 'Enrollment not found.' });

    const code = `FORSSATI-CERT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    db.transaction(() => {
      db.prepare(
        `UPDATE training_enrollments SET status = 'completed', certificate_code = ?, certificate_issued_at = datetime('now') WHERE id = ?`
      ).run(code, enrollment.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'certificate_issued', ?, ?, 'candidate-dashboard')`
      ).run(crypto.randomUUID(), enrollment.user_id, 'Verified Certificate Issued', `Certificate ${code} issued for ${enrollment.title_fr}`);
    })();

    res.json({ ok: true, certificateCode: code });
  });

  // ==========================================
  // ADMIN CONTROL CENTER
  // ==========================================
  router.get('/admin/overview', requireAuth, (req: AuthedRequest, res) => {
    const roles = req.user!.roles;
    if (
      !hasPermission(roles, 'moderate_content') &&
      !hasPermission(roles, 'view_analytics') &&
      !hasPermission(roles, 'manage_support') &&
      !hasPermission(roles, 'assign_roles')
    ) {
      return res.status(403).json({ error: 'Admin or staff role required.' });
    }

    const indicators = {
      totalUsers: (db.prepare('SELECT COUNT(*) as c FROM profiles').get() as { c: number }).c,
      activeCandidates: (db.prepare("SELECT COUNT(*) as c FROM user_roles WHERE role = 'candidate'").get() as { c: number }).c,
      registeredCompanies: (db.prepare('SELECT COUNT(*) as c FROM companies').get() as { c: number }).c,
      verifiedCompanies: (db.prepare('SELECT COUNT(*) as c FROM companies WHERE verified = 1').get() as { c: number }).c,
      publishedJobs: (db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status = 'published'").get() as { c: number }).c,
      pendingJobs: (db.prepare("SELECT COUNT(*) as c FROM jobs WHERE status = 'pending_moderation'").get() as { c: number }).c,
      applications: (db.prepare('SELECT COUNT(*) as c FROM applications').get() as { c: number }).c,
      trainingListings: (db.prepare('SELECT COUNT(*) as c FROM training_courses').get() as { c: number }).c,
      reportedContent: (db.prepare("SELECT COUNT(*) as c FROM reports WHERE status = 'open'").get() as { c: number }).c,
      newRegistrations7d: (db.prepare("SELECT COUNT(*) as c FROM profiles WHERE created_at >= datetime('now', '-7 days')").get() as { c: number }).c,
    };

    const users = (
      db
        .prepare('SELECT id, email, full_name as fullName, email_verified as emailVerified, mfa_enabled as mfaEnabled, is_active as isActive, created_at as createdAt FROM profiles ORDER BY created_at DESC LIMIT 100')
        .all() as Array<Record<string, unknown>>
    ).map((u) => {
        const userRoles = (db.prepare('SELECT role FROM user_roles WHERE user_id = ?').all(u.id) as Array<{ role: string }>).map(
          (r) => r.role
        );
        return { ...u, roles: userRoles };
      });

    const companies = db
      .prepare(
        `SELECT c.*, ci.name_fr as cityName FROM companies c LEFT JOIN cities ci ON ci.id = c.city_id ORDER BY c.verified ASC, c.created_at DESC`
      )
      .all();

    const jobs = db
      .prepare(
        `SELECT j.*, c.name as companyName, ci.name_fr as cityName
         FROM jobs j JOIN companies c ON c.id = j.company_id JOIN cities ci ON ci.id = j.city_id
         ORDER BY CASE WHEN j.status = 'pending_moderation' THEN 0 ELSE 1 END, j.created_at DESC`
      )
      .all();

    const providers = db.prepare('SELECT * FROM training_providers ORDER BY verified ASC, created_at DESC').all();
    const courses = db
      .prepare(
        `SELECT tc.*, tp.name as providerName, tp.verified as providerVerified
         FROM training_courses tc
         JOIN training_providers tp ON tp.id = tc.provider_id
         ORDER BY tc.created_at DESC`
      )
      .all();
    const reports = db.prepare('SELECT * FROM reports ORDER BY created_at DESC LIMIT 50').all();
    const tickets = db.prepare('SELECT * FROM support_tickets ORDER BY created_at DESC LIMIT 50').all();
    const auditLogs = db
      .prepare(
        `SELECT al.*, p.email as actorEmail FROM audit_logs al LEFT JOIN profiles p ON p.id = al.actor_user_id ORDER BY al.created_at DESC LIMIT 60`
      )
      .all();
    const securityEvents = db.prepare('SELECT * FROM security_events ORDER BY created_at DESC LIMIT 50').all();
    const aiUsage = db
      .prepare(
        `SELECT feature, provider, COUNT(*) as total FROM ai_usage GROUP BY feature, provider ORDER BY total DESC`
      )
      .all();
    const categoryDistribution = db
      .prepare(
        `SELECT jc.name_en as name, COUNT(j.id) as count
         FROM job_categories jc LEFT JOIN jobs j ON j.category_id = jc.id
         GROUP BY jc.id ORDER BY count DESC`
      )
      .all();
    const regionDistribution = db
      .prepare(
        `SELECT r.name_en as name, COUNT(j.id) as count
         FROM regions r LEFT JOIN jobs j ON j.region_id = r.id
         GROUP BY r.id ORDER BY count DESC`
      )
      .all();
    const settings = db.prepare('SELECT key, value FROM platform_settings').all();
    const translations = db.prepare('SELECT * FROM translations ORDER BY key').all();

    res.json({
      indicators,
      users,
      companies,
      jobs,
      providers,
      courses,
      reports,
      tickets,
      auditLogs,
      securityEvents,
      aiUsage,
      categoryDistribution,
      regionDistribution,
      settings,
      translations,
    });
  });

  router.post('/admin/companies/:id/verify', requirePermission('verify_companies'), (req: AuthedRequest, res) => {
    const decision = req.body?.decision === 'verified' ? 'verified' : 'rejected';
    const note = String(req.body?.note || '').slice(0, 500);

    const company = db.prepare('SELECT id, owner_user_id, name FROM companies WHERE id = ?').get(req.params.id) as
      | { id: string; owner_user_id: string; name: string }
      | undefined;
    if (!company) return res.status(404).json({ error: 'Company not found.' });

    db.transaction(() => {
      db.prepare(
        `UPDATE companies SET verified = ?, verification_status = ?, updated_at = datetime('now') WHERE id = ?`
      ).run(decision === 'verified' ? 1 : 0, decision, company.id);

      db.prepare(
        `UPDATE company_verifications SET status = ?, reviewed_by = ?, review_note = ?, reviewed_at = datetime('now') WHERE company_id = ? AND status = 'pending'`
      ).run(decision, req.user!.id, note, company.id);

      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'company_verification', ?, ?, 'employer-dashboard')`
      ).run(
        crypto.randomUUID(),
        company.owner_user_id,
        'Company Verification Updated',
        `Verification status for ${company.name}: ${decision}`
      );

      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: `COMPANY_VERIFICATION_${decision.toUpperCase()}`,
        targetType: 'company',
        targetId: company.id,
        metadata: { note },
      });
    })();

    res.json({ ok: true, verificationStatus: decision });
  });

  router.post('/admin/providers/:id/verify', requirePermission('verify_companies'), (req: AuthedRequest, res) => {
    const verified = Boolean(req.body?.verified);
    db.prepare('UPDATE training_providers SET verified = ? WHERE id = ?').run(verified ? 1 : 0, req.params.id);
    writeAuditLog(db, {
      actorUserId: req.user!.id,
      action: verified ? 'PROVIDER_VERIFIED' : 'PROVIDER_UNVERIFIED',
      targetType: 'training_provider',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  });

  router.post('/admin/courses/:id/status', requirePermission('moderate_content'), (req: AuthedRequest, res) => {
    const status = req.body?.status;
    if (!['published', 'draft', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid course status.' });
    }
    const course = db.prepare('SELECT id FROM training_courses WHERE id = ?').get(req.params.id);
    if (!course) return res.status(404).json({ error: 'Course not found.' });
    db.prepare('UPDATE training_courses SET status = ? WHERE id = ?').run(status, req.params.id);
    writeAuditLog(db, {
      actorUserId: req.user!.id,
      action: `COURSE_STATUS_${String(status).toUpperCase()}`,
      targetType: 'training_course',
      targetId: req.params.id,
    });
    res.json({ ok: true, status });
  });

  router.post('/admin/jobs/:id/moderate', requirePermission('moderate_content'), (req: AuthedRequest, res) => {
    const status = req.body?.status;
    if (!['published', 'rejected', 'archived'].includes(status)) {
      return res.status(400).json({ error: 'Invalid moderation status.' });
    }
    const job = db
      .prepare('SELECT j.id, j.title_fr, c.owner_user_id FROM jobs j JOIN companies c ON c.id = j.company_id WHERE j.id = ?')
      .get(req.params.id) as { id: string; title_fr: string; owner_user_id: string } | undefined;
    if (!job) return res.status(404).json({ error: 'Job not found.' });

    db.transaction(() => {
      db.prepare("UPDATE jobs SET status = ?, updated_at = datetime('now') WHERE id = ?").run(status, job.id);
      db.prepare(
        `INSERT INTO notifications (id, user_id, type, title, body, link)
         VALUES (?, ?, 'job_moderated', ?, ?, 'employer-dashboard')`
      ).run(crypto.randomUUID(), job.owner_user_id, 'Job Status Updated', `${job.title_fr} is now ${status}`);

      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: `JOB_MODERATED_${status.toUpperCase()}`,
        targetType: 'job',
        targetId: job.id,
      });
    })();
    res.json({ ok: true, status });
  });

  router.post('/admin/jobs/bulk-moderate', requirePermission('moderate_content'), (req: AuthedRequest, res) => {
    const schema = z.object({
      jobIds: z.array(z.string()).min(1).max(50),
      status: z.enum(['published', 'rejected', 'archived']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid bulk request.' });

    db.transaction(() => {
      const stmt = db.prepare("UPDATE jobs SET status = ?, updated_at = datetime('now') WHERE id = ?");
      for (const id of parsed.data.jobIds) {
        stmt.run(parsed.data.status, id);
      }
      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: `BULK_JOB_MODERATE_${parsed.data.status.toUpperCase()}`,
        targetType: 'job',
        metadata: { count: parsed.data.jobIds.length },
      });
    })();
    res.json({ ok: true, count: parsed.data.jobIds.length });
  });

  router.post('/admin/users/:id/roles', requirePermission('assign_roles'), (req: AuthedRequest, res) => {
    const schema = z.object({
      roles: z.array(z.enum(ALL_ROLES as unknown as [UserRole, ...UserRole[]])).min(1),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid roles payload.' });

    db.transaction(() => {
      db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(req.params.id);
      const ins = db.prepare('INSERT INTO user_roles (user_id, role, assigned_by) VALUES (?, ?, ?)');
      for (const r of parsed.data.roles) {
        ins.run(req.params.id, r, req.user!.id);
      }
      writeAuditLog(db, {
        actorUserId: req.user!.id,
        action: 'USER_ROLES_UPDATED',
        targetType: 'profile',
        targetId: req.params.id,
        metadata: { roles: parsed.data.roles },
      });
    })();
    res.json({ ok: true });
  });

  router.post('/admin/reports/:id/resolve', requirePermission('moderate_content'), (req: AuthedRequest, res) => {
    const status = req.body?.status === 'dismissed' ? 'dismissed' : 'resolved';
    const note = String(req.body?.note || '').slice(0, 500);
    db.prepare(
      `UPDATE reports SET status = ?, resolution_note = ?, resolved_by = ?, resolved_at = datetime('now') WHERE id = ?`
    ).run(status, note, req.user!.id, req.params.id);
    writeAuditLog(db, {
      actorUserId: req.user!.id,
      action: `REPORT_${status.toUpperCase()}`,
      targetType: 'report',
      targetId: req.params.id,
    });
    res.json({ ok: true });
  });

  router.post('/admin/tickets/:id/reply', requirePermission('manage_support'), (req: AuthedRequest, res) => {
    const reply = String(req.body?.reply || '').trim();
    if (!reply) return res.status(400).json({ error: 'Reply text is required.' });
    db.prepare(
      `UPDATE support_tickets SET reply = ?, status = 'resolved', assigned_to = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(reply, req.user!.id, req.params.id);
    res.json({ ok: true });
  });

  router.post('/admin/taxonomies/category', requirePermission('manage_taxonomies'), (req: AuthedRequest, res) => {
    const schema = z.object({
      nameAr: z.string().min(2),
      nameFr: z.string().min(2),
      nameEn: z.string().min(2),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid category.' });
    const id = `cat-${crypto.randomBytes(4).toString('hex')}`;
    const slug = parsed.data.nameEn.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + id.slice(-4);
    db.prepare('INSERT INTO job_categories (id, slug, name_ar, name_fr, name_en) VALUES (?, ?, ?, ?, ?)').run(
      id,
      slug,
      parsed.data.nameAr.trim(),
      parsed.data.nameFr.trim(),
      parsed.data.nameEn.trim()
    );
    res.status(201).json({ id });
  });

  router.put('/admin/settings', requirePermission('manage_platform_settings'), (req: AuthedRequest, res) => {
    const schema = z.object({ key: z.string().min(2), value: z.string().min(1) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Invalid setting.' });
    db.prepare(
      `INSERT INTO platform_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`
    ).run(parsed.data.key, parsed.data.value);
    writeAuditLog(db, {
      actorUserId: req.user!.id,
      action: 'PLATFORM_SETTING_UPDATED',
      targetType: 'platform_settings',
      targetId: parsed.data.key,
    });
    res.json({ ok: true });
  });

  router.get('/admin/export/:entity', requirePermission('view_analytics'), (req, res) => {
    const entity = req.params.entity;
    let rows: Array<Record<string, unknown>> = [];
    if (entity === 'jobs') {
      rows = db.prepare('SELECT id, title_en, contract_type, status, salary_min_mad, salary_max_mad, created_at FROM jobs').all() as Array<Record<string, unknown>>;
    } else if (entity === 'companies') {
      rows = db.prepare('SELECT id, name, sector, verified, verification_status, ice_number, created_at FROM companies').all() as Array<Record<string, unknown>>;
    } else {
      return res.status(400).json({ error: 'Unsupported export entity.' });
    }

    if (rows.length === 0) {
      res.setHeader('Content-Type', 'text/csv');
      return res.send('');
    }
    const headers = Object.keys(rows[0]);
    const lines = [
      headers.map(escapeCsvCell).join(','),
      ...rows.map((r) => headers.map((h) => escapeCsvCell(r[h])).join(',')),
    ];
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="forssati-${entity}.csv"`);
    res.send(lines.join('\n'));
  });

  // ==========================================
  // FORSSATI AI ASSISTANT
  // ==========================================
  router.post('/ai/assist', aiLimiter, async (req: AuthedRequest, res) => {
    const schema = z.object({
      feature: z.enum([
        'cv_create',
        'cv_improve',
        'cover_letter',
        'job_explain',
        'interview_prep',
        'cv_translate',
        'skill_recommendations',
        'career_guidance',
      ]),
      locale: z.enum(['ar', 'fr', 'en']).default('ar'),
      inputText: z.string().min(3).max(4000),
      targetLanguage: z.enum(['ar', 'fr', 'en']).optional(),
      jobContext: z.string().max(1000).optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Please provide input text (at least 3 characters).' });
    }
    try {
      const result = await runForssatiAI(db, req.user?.id ?? null, parsed.data);
      res.json(result);
    } catch (err) {
      if (err instanceof Error && err.message === 'DAILY_AI_LIMIT_REACHED') {
        return res.status(429).json({ error: 'Daily AI assistant limit reached for today.' });
      }
      res.status(500).json({ error: 'Unable to process AI request at the moment.' });
    }
  });

  router.use((_req, res) => {
    res.status(404).json({ error: 'API endpoint not found' });
  });

  return router;
}
