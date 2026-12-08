"use client";

import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";

// Deze twee waarden zijn bedoeld om openbaar te zijn (de beveiliging zit in de database-regels).
const url = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://nsdlzlvgfzydnujmljxz.supabase.co";
const key =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5zZGx6bHZnZnp5ZG51am1sanh6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY3Mjc1MDMsImV4cCI6MjExMjMwMzUwM30.0QuBL1i2cEWc46The2JIHBiBumc7-reGdHOQWYJJWMo";

export const supabaseConfigured = Boolean(url && key);

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!supabaseConfigured) return null;
  if (!client) client = createBrowserClient(url!, key!);
  return client;
}
