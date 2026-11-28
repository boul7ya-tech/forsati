export interface SupabasePublicConfig {
  url: string;
  publishableKey: string;
  configured: boolean;
}

const DEFAULT_PROJECT_URL = 'https://mnxmcxylosxtjkxiqihp.supabase.co';

function readPublicEnv(key: 'NEXT_PUBLIC_SUPABASE_URL' | 'NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY'): string {
  // 1. Check Node/Next.js SSR process.env when available
  if (typeof process !== 'undefined' && process.env && typeof process.env[key] === 'string') {
    const val = process.env[key]!.trim();
    if (val) return val;
  }

  // 2. Check Vite client env (requires envPrefix to include NEXT_PUBLIC_)
  try {
    const metaEnv = (import.meta as unknown as { env?: Record<string, unknown> }).env;
    if (metaEnv && typeof metaEnv[key] === 'string') {
      const val = (metaEnv[key] as string).trim();
      if (val) return val;
    }
  } catch {
    // Ignore when running outside ESM/Vite
  }

  return '';
}

export function getSupabasePublicConfig(): SupabasePublicConfig {
  const rawUrl = readPublicEnv('NEXT_PUBLIC_SUPABASE_URL') || DEFAULT_PROJECT_URL;
  const publishableKey = readPublicEnv('NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY');

  let normalizedUrl = '';
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      normalizedUrl = parsed.origin;
    }
  } catch {
    normalizedUrl = '';
  }

  return {
    url: normalizedUrl,
    publishableKey,
    configured: Boolean(normalizedUrl && publishableKey),
  };
}
