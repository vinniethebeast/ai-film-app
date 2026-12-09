import "server-only";
import { admin } from "./admin";

// Gratis uploads van eigen AI-video's (gemaakt met elke tool). Nieuwe makers: eerst handmatig goedkeuren.
export const UPLOAD_MAX_BYTES = 50 * 1024 * 1024; // Supabase-limiet per bestand
export const UPLOAD_MAX_SECONDS = 15 * 60;
export const UPLOADS_PER_DAY = 3;
export const TRUSTED_AFTER = 2; // na 2 goedgekeurde uploads direct online

export async function approvedUploads(userId: string) {
  const { count } = await admin().from("videos").select("id", { count: "exact", head: true })
    .eq("user_id", userId).eq("studio->>source", "upload").eq("studio->>review", "ok");
  return count ?? 0;
}
