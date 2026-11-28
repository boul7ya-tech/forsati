import { createServerClient, type CookieOptions } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from './env';

export interface NextCookieItem {
  name: string;
  value: string;
}

export interface NextCookieStore {
  getAll(): NextCookieItem[];
  set?(name: string, value: string, options?: CookieOptions): void;
}

/**
 * Next.js App Router SSR Supabase client.
 * Pass `await cookies()` from `next/headers` when invoked inside Server Components,
 * Route Handlers, or Server Actions.
 */
export function createSupabaseServerClient(cookieStore: NextCookieStore): SupabaseClient | null {
  if (typeof window !== 'undefined') {
    throw new Error('createSupabaseServerClient must only be called on the server.');
  }
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;

  return createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        if (!cookieStore.set) return;
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Called from a Server Component where cookie writes are handled by middleware
        }
      },
    },
  });
}
