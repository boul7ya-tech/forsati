import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Request, Response } from 'express';
import { getSupabasePublicConfig } from '../src/lib/supabase/env';

function assertServerOnly() {
  if (typeof window !== 'undefined') {
    throw new Error('server/supabase.ts must never run in the browser.');
  }
}

export interface SupabaseStatus {
  projectUrl: string;
  urlConfigured: boolean;
  publishableKeyConfigured: boolean;
  serviceRoleConfigured: boolean;
  connected: boolean;
  schemaReady: boolean;
  mode: 'supabase' | 'local-sqlite-fallback';
  message: string;
}

export function getSupabaseServerSecrets() {
  assertServerOnly();
  const publicCfg = getSupabasePublicConfig();
  const serviceRoleKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  return {
    ...publicCfg,
    serviceRoleKey,
    serviceRoleConfigured: Boolean(serviceRoleKey),
  };
}

/**
 * Request-scoped Supabase SSR client for Express routes using cookies.
 */
export function createExpressSupabaseClient(req: Request, res: Response): SupabaseClient | null {
  assertServerOnly();
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        const parsed = parseCookieHeader(req.headers.cookie ?? '');
        return parsed.map((c) => ({ name: c.name, value: c.value ?? '' }));
      },
      setAll(cookiesToSet) {
        for (const { name, value, options } of cookiesToSet) {
          res.append(
            'Set-Cookie',
            serializeCookieHeader(name, value, {
              ...options,
              httpOnly: true,
              secure: true,
              sameSite: 'none',
              partitioned: true,
            })
          );
        }
      },
    },
  });
}

/**
 * Server-only privileged Supabase admin client using SUPABASE_SERVICE_ROLE_KEY.
 * Never exposed to browser bundles.
 */
export function createSupabaseAdminClient(): SupabaseClient | null {
  const { url, serviceRoleKey } = getSupabaseServerSecrets();
  if (!url || !serviceRoleKey) return null;

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

/**
 * Verifies real live connectivity to the configured Supabase project and checks
 * whether FORSSATI tables have been migrated.
 */
export async function checkSupabaseConnection(): Promise<SupabaseStatus> {
  const { url, publishableKey, serviceRoleKey, serviceRoleConfigured } = getSupabaseServerSecrets();
  const urlConfigured = Boolean(url);
  const publishableKeyConfigured = Boolean(publishableKey);

  if (!urlConfigured || (!publishableKeyConfigured && !serviceRoleConfigured)) {
    return {
      projectUrl: url,
      urlConfigured,
      publishableKeyConfigured,
      serviceRoleConfigured,
      connected: false,
      schemaReady: false,
      mode: 'local-sqlite-fallback',
      message:
        'Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (and/or SUPABASE_SERVICE_ROLE_KEY) in environment variables; running local SQLite fallback.',
    };
  }

  const keyToUse = serviceRoleKey || publishableKey;
  try {
    const authHealthRes = await fetch(`${url}/auth/v1/health`, {
      headers: { apikey: keyToUse },
      signal: AbortSignal.timeout(5000),
    });

    if (!authHealthRes.ok) {
      return {
        projectUrl: url,
        urlConfigured,
        publishableKeyConfigured,
        serviceRoleConfigured,
        connected: false,
        schemaReady: false,
        mode: 'local-sqlite-fallback',
        message: `Supabase auth health check returned HTTP ${authHealthRes.status}.`,
      };
    }

    const client = createClient(url, keyToUse, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error: schemaErr } = await client.from('regions').select('id').limit(1);
    const schemaReady = !schemaErr;

    return {
      projectUrl: url,
      urlConfigured,
      publishableKeyConfigured,
      serviceRoleConfigured,
      connected: true,
      schemaReady,
      mode: schemaReady ? 'supabase' : 'local-sqlite-fallback',
      message: schemaReady
        ? 'Connected to Supabase PostgreSQL with FORSSATI schema.'
        : `Connected to Supabase Auth/Gateway, but schema check returned: ${schemaErr?.message ?? 'missing tables'}. Run supabase/migrations/*.sql.`,
    };
  } catch (err) {
    return {
      projectUrl: url,
      urlConfigured,
      publishableKeyConfigured,
      serviceRoleConfigured,
      connected: false,
      schemaReady: false,
      mode: 'local-sqlite-fallback',
      message: err instanceof Error ? err.message : 'Unable to reach Supabase project.',
    };
  }
}
