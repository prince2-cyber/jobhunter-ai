import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db-types";
import { publicEnv } from "@/lib/env";

/**
 * Service-role client. Server only, never imported by client components.
 * It bypasses RLS, so every query must filter by user_id explicitly.
 */
export function createSupabaseAdminClient(): SupabaseClient<Database> {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set. The automation pipeline needs it.");
  if (!publicEnv.supabaseUrl) throw new Error("NEXT_PUBLIC_SUPABASE_URL is not set");

  return createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
