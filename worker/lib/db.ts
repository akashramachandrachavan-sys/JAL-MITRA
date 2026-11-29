import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Server-side Supabase client using the service-role key (bypasses RLS).
 * Created per request, never cached across requests, and never exposed to the browser.
 */
export function getDb(env: Env): SupabaseClient {
  return createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}

/** Postgres functions raise short tokens (e.g. NOT_FOUND). Pull the token out of the error message. */
export function rpcToken<T extends string>(error: { message?: string } | null, tokens: readonly T[]): T | null {
  if (!error?.message) return null;
  return tokens.find((t) => error.message!.includes(t)) ?? null;
}
