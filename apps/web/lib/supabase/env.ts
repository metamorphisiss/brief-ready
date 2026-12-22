/**
 * Supabase NEW API keys only.
 *  - NEXT_PUBLIC_SUPABASE_URL
 *  - NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY  (sb_publishable_..., safe in the browser)
 * The secret key (SUPABASE_SECRET_KEY, sb_secret_...) is read only in lib/supabase/admin.ts.
 * The legacy anon / service_role keys are deliberately not supported.
 */
export type SupabaseEnv = { url: string; key: string };

export function getSupabaseEnv(): SupabaseEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return null;
  if (!/^https?:\/\//.test(url)) return null;
  // the untouched placeholders from .env.example are not a real setup
  if (url.includes("<") || key.endsWith("...")) return null;
  return { url, key };
}
