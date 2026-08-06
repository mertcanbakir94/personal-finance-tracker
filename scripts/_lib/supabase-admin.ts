import { createClient } from "@supabase/supabase-js";

/**
 * ⚠️ service_role anahtarı RLS'i BYPASS EDER.
 * Sadece GitHub Actions cron script'lerinde kullanılır, asla istemcide.
 */
export function supabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY eksik");
  return createClient(url, key, { auth: { persistSession: false } });
}
