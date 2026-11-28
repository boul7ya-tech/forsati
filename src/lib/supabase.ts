import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from './supabase/env';
import { createSupabaseServerClient, type NextCookieStore } from './supabase/server';

export interface ServerSupabaseOptions {
  /**
   * Optional Next.js App Router cookie store (`await cookies()` from `next/headers`)
   * for session-aware Route Handlers and Server Actions.
   */
  cookieStore?: NextCookieStore;
  /**
   * Optional user JWT / Authorization header value (`Bearer <token>` or raw token)
   * for stateless API routes enforcing Row Level Security as the caller.
   */
  accessToken?: string;
}

let cachedClient: SupabaseClient | null = null;
let cachedConfigKey = '';

function buildClientConfigKey(url: string, publishableKey: string): string {
  return `${url}::${publishableKey}`;
}

/**
 * Safely initializes or returns the shared Supabase client using
 * `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
 * Returns `null` when required public environment variables are not configured.
 */
export function getSupabaseClient(): SupabaseClient | null {
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) {
    return null;
  }

  const nextKey = buildClientConfigKey(url, publishableKey);
  if (cachedClient && cachedConfigKey === nextKey) {
    return cachedClient;
  }

  cachedClient = createClient(url, publishableKey);
  cachedConfigKey = nextKey;
  return cachedClient;
}

/**
 * Shared Supabase client initialized with `NEXT_PUBLIC_SUPABASE_URL` and
 * `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, or `null` if env vars are not set.
 */
export const supabase: SupabaseClient | null = getSupabaseClient();

/**
 * Server-side helper to safely initialize a request-scoped Supabase client
 * for API routes or Server Actions.
 *
 * - Enforces server-only execution (`typeof window === 'undefined'`).
 * - Disables session persistence and auto-refresh on stateless requests to
 *   prevent cross-request credential leakage.
 * - Uses `@supabase/ssr` cookie binding when `cookieStore` is supplied, or
 *   forwards an optional `accessToken` Bearer header for RLS enforcement.
 */
export function createServerSupabaseClient(
  options: ServerSupabaseOptions = {}
): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error(
      'createServerSupabaseClient must only be called on the server (API routes or Server Actions).'
    );
  }

  if (options.cookieStore) {
    return createSupabaseServerClient(options.cookieStore);
  }

  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) {
    return null;
  }

  const rawToken = options.accessToken?.trim() ?? '';
  const normalizedToken = rawToken.replace(/^Bearer\s+/i, '').trim();

  return createClient(url, publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
    ...(normalizedToken
      ? {
          global: {
            headers: {
              Authorization: `Bearer ${normalizedToken}`,
            },
          },
        }
      : {}),
  });
}

/**
 * Strict variant of `createServerSupabaseClient` for API routes and Server
 * Actions that require Supabase to be configured and fail fast otherwise.
 */
export function requireServerSupabaseClient(
  options: ServerSupabaseOptions = {}
): SupabaseClient {
  const client = createServerSupabaseClient(options);
  if (!client) {
    throw new Error(
      'Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY.'
    );
  }
  return client;
}
