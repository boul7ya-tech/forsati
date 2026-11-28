import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type Database from 'better-sqlite3';
import type { Permission, UserRole, UserSession } from '../src/types/forssati';
import { hasPermission } from '../src/lib/domain';

const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16
    ? process.env.SESSION_SECRET.trim()
    : EPHEMERAL_HMAC_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  if (!salt || !originalHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function generateSessionToken(): { rawToken: string; tokenHash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(raw)
    .digest('hex');
  const rawToken = `${raw}.${sig}`;
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  return { rawToken, tokenHash };
}

export function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export interface AuthedRequest extends Request {
  user?: UserSession;
  sessionTokenHash?: string;
}

export function attachSessionMiddleware(db: Database.Database) {
  return (req: AuthedRequest, _res: Response, next: NextFunction) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    const token = authHeader.slice('Bearer '.length).trim();
    if (!token) return next();

    const parts = token.split('.');
    if (parts.length !== 2) return next();
    const [raw, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(raw)
      .digest('hex');
    const sigBuf = Buffer.from(sig, 'hex');
    const expBuf = Buffer.from(expectedSig, 'hex');
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return next();
    }

    const tokenHash = hashToken(token);
    const sessionRow = db
      .prepare(
        `SELECT s.user_id, s.expires_at, p.email, p.full_name, p.locale, p.email_verified, p.mfa_enabled, p.is_active
         FROM sessions s
         JOIN profiles p ON p.id = s.user_id
         WHERE s.token_hash = ? AND s.revoked_at IS NULL`
      )
      .get(tokenHash) as
      | {
          user_id: string;
          expires_at: string;
          email: string;
          full_name: string;
          locale: 'ar' | 'fr' | 'en';
          email_verified: number;
          mfa_enabled: number;
          is_active: number;
        }
      | undefined;

    if (!sessionRow || !sessionRow.is_active) {
      return next();
    }
    if (new Date(sessionRow.expires_at).getTime() <= Date.now()) {
      return next();
    }

    const roleRows = db
      .prepare('SELECT role FROM user_roles WHERE user_id = ?')
      .all(sessionRow.user_id) as Array<{ role: UserRole }>;

    const companyRow = db
      .prepare('SELECT company_id FROM company_members WHERE user_id = ? LIMIT 1')
      .get(sessionRow.user_id) as { company_id: string } | undefined;

    const providerRow = db
      .prepare('SELECT id FROM training_providers WHERE owner_user_id = ? LIMIT 1')
      .get(sessionRow.user_id) as { id: string } | undefined;

    req.user = {
      id: sessionRow.user_id,
      email: sessionRow.email,
      fullName: sessionRow.full_name,
      locale: sessionRow.locale,
      emailVerified: Boolean(sessionRow.email_verified),
      mfaEnabled: Boolean(sessionRow.mfa_enabled),
      roles: roleRows.map((r) => r.role),
      companyId: companyRow?.company_id ?? null,
      providerId: providerRow?.id ?? null,
    };
    req.sessionTokenHash = tokenHash;
    next();
  };
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required' });
  }
  next();
}

export function requirePermission(permission: Permission) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }
    if (!hasPermission(req.user.roles, permission)) {
      return res.status(403).json({ error: 'Insufficient permissions for this action' });
    }
    next();
  };
}

// Sliding-window in-memory rate limiter
const rateBuckets = new Map<string, number[]>();

export function createRateLimiter(options: {
  keyPrefix: string;
  windowMs: number;
  maxRequests: number;
}) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const actor = req.user?.id || req.ip || 'anonymous';
    const key = `${options.keyPrefix}:${actor}`;
    const now = Date.now();
    const cutoff = now - options.windowMs;
    const timestamps = (rateBuckets.get(key) || []).filter((t) => t > cutoff);
    if (timestamps.length >= options.maxRequests) {
      return res.status(429).json({
        error: 'Rate limit exceeded. Please try again shortly.',
      });
    }
    timestamps.push(now);
    rateBuckets.set(key, timestamps);
    next();
  };
}

export function writeAuditLog(
  db: Database.Database,
  entry: {
    actorUserId?: string | null;
    action: string;
    targetType: string;
    targetId?: string | null;
    metadata?: Record<string, unknown>;
    ipAddress?: string;
  }
) {
  db.prepare(
    `INSERT INTO audit_logs (id, actor_user_id, action, target_type, target_id, metadata_json, ip_address)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    entry.actorUserId ?? null,
    entry.action,
    entry.targetType,
    entry.targetId ?? null,
    JSON.stringify(entry.metadata ?? {}),
    entry.ipAddress ?? null
  );
}

export function writeSecurityEvent(
  db: Database.Database,
  entry: {
    userId?: string | null;
    eventType: string;
    severity: 'info' | 'warning' | 'critical';
    details: string;
    ipAddress?: string;
  }
) {
  db.prepare(
    `INSERT INTO security_events (id, user_id, event_type, severity, details, ip_address)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    entry.userId ?? null,
    entry.eventType,
    entry.severity,
    entry.details,
    entry.ipAddress ?? null
  );
}
