import { createServerClient, type CookieOptions } from '@supabase/ssr';
import { getSupabasePublicConfig } from './env';
import type { NextCookieItem } from './server';

export interface NextMiddlewareRequestLike {
  cookies: {
    getAll(): NextCookieItem[];
    set(name: string, value: string): void;
  };
}

export interface NextMiddlewareResponseLike {
  cookies: {
    set(name: string, value: string, options?: CookieOptions): void;
  };
}

/**
 * Refreshes the Supabase SSR auth session inside Next.js Middleware (`middleware.ts`).
 */
export async function updateSupabaseSession<T extends NextMiddlewareResponseLike>(
  request: NextMiddlewareRequestLike,
  createNextResponse: () => T
): Promise<T> {
  let response = createNextResponse();
  const { url, publishableKey, configured } = getSupabasePublicConfig();
  if (!configured) {
    return response;
  }

  const supabase = createServerClient(url, publishableKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = createNextResponse();
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  await supabase.auth.getUser();
  return response;
}
