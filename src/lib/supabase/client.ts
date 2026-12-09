"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Deze twee waarden zijn bedoeld om openbaar te zijn (de beveiliging zit in de database-regels).
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "./config";
const url = SUPABASE_URL;
const key = SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createBrowserClient(url!, key!);
  return client;
}
