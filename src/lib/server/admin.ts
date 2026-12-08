import "server-only";
import { createClient } from "@supabase/supabase-js";
import { createFalClient } from "@fal-ai/client";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://nsdlzlvgfzydnujmljxz.supabase.co";

export const MODEL_ID = "fal-ai/veo3.1/lite";
export const MODEL_NAME = "Veo 3.1 Lite";
export const DAILY_LIMIT = Number(process.env.DAILY_VIDEO_LIMIT || 3);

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

export async function userFromRequest(req: Request) {
  const token = req.headers.get("authorization")?.replace("Bearer ", "");
  if (!token) return null;
  const { data } = await admin().auth.getUser(token);
  return data.user;
}
