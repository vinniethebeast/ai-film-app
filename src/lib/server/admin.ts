import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createFalClient } from "@fal-ai/client";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://nsdlzlvgfzydnujmljxz.supabase.co";

// Maximaal bedrag (USD) dat één maker per 24 uur aan AI-video mag uitgeven.
export const DAILY_BUDGET_USD = Number(process.env.DAILY_BUDGET_USD || 16); // Victor 12-10: $16 per dag (rolling 24 uur)

export function missingKeys() {
  return ["SUPABASE_SECRET_KEY", "FAL_KEY"].filter((k) => !process.env[k]);
}

export function admin() {
  return createClient(SUPABASE_URL, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function fal() {
  return createFalClient({ credentials: process.env.FAL_KEY });
}

// Is dit account geblokkeerd door de beheerder? ("*" zodat het ook werkt vóór 15_moderation.sql)
export async function isBanned(userId: string) {
  const { data } = await admin().from("profiles").select("*").eq("id", userId).maybeSingle();
  return Boolean((data as { banned_at?: string | null } | null)?.banned_at);
}

export async function userFromRequest(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user;
}
