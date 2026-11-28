import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from './env';

let cachedBrowserClient: SupabaseClient | null = null;

/**
 * Browser-safe Supabase SSR client using NEXT_PUBLIC_SUPABASE_URL and
 * NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY. Returns null when the publishable
 * key is not yet configured in environment variables.
 */
export function createSupabaseBrowserClient(): SupabaseClient | null {
  if (cachedBrowserClient) return cachedBrowserClient;
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) return null;

  cachedBrowserClient = createBrowserClient(url, publishableKey);
  return cachedBrowserClient;
}
