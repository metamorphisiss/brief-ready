import "server-only";
import { createClient } from "@supabase/supabase-js";

/**
 * Privileged client using the NEW secret key (sb_secret_...). Server only.
 * Use it for token-scoped public routes (share links) and nothing else.
 * Never import this from a Client Component; the secret key is rejected by Supabase in browsers.
 */
export function createAdminClient() {
  const url = process.env.SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) return null;
  return createClient(url, secret, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
