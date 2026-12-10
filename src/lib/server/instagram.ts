import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { admin } from "./admin";
import { SITE_URL } from "@/lib/site";

// Instagram API met Instagram-login: @seedreel.ai koppelen en Reels posten.
const GRAPH = "https://graph.instagram.com/v23.0";
export const igConfigured = () => Boolean(process.env.IG_APP_ID && process.env.IG_APP_SECRET);
export const IG_REDIRECT = `${SITE_URL}/api/social/instagram/callback`;

// state = tijd + handtekening, zodat alleen een koppeling die wij startten wordt aangenomen.
const sign = (s: string) => createHmac("sha256", process.env.IG_APP_SECRET!).update(s).digest("hex").slice(0, 32);
export const makeState = () => {
  const t = String(Date.now());
  return `${t}.${sign(t)}`;
};
export function checkState(state: string | null) {
  const [t, h] = (state ?? "").split(".");
  if (!t || !h || Date.now() - Number(t) > 15 * 60_000) return false;
  const a = Buffer.from(sign(t));
  const b = Buffer.from(h);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function authorizeUrl() {
  const u = new URL("https://www.instagram.com/oauth/authorize");
  u.searchParams.set("client_id", process.env.IG_APP_ID!);
  u.searchParams.set("redirect_uri", IG_REDIRECT);
  u.searchParams.set("response_type", "code");
  u.searchParams.set("scope", "instagram_business_basic,instagram_business_content_publish");
  u.searchParams.set("state", makeState());
  return u.toString();
}

async function json(r: Response) {
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error?.message || d.error_message || `Instagram error ${r.status}`);
  return d;
}

// Code → kort token → lang token (60 dagen) → opslaan.
export async function connect(code: string) {
  const form = new URLSearchParams({
    client_id: process.env.IG_APP_ID!, client_secret: process.env.IG_APP_SECRET!,
    grant_type: "authorization_code", redirect_uri: IG_REDIRECT, code,
  });
  const short = await json(await fetch("https://api.instagram.com/oauth/access_token", { method: "POST", body: form }));
  const long = await json(await fetch(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(process.env.IG_APP_SECRET!)}&access_token=${encodeURIComponent(short.access_token)}`));
  const me = await json(await fetch(`${GRAPH}/me?fields=user_id,username&access_token=${encodeURIComponent(long.access_token)}`));
  const { error } = await admin().from("social_accounts").upsert({
    platform: "instagram", account_id: String(me.user_id ?? short.user_id), username: me.username ?? null, token: long.access_token,
    expires_at: new Date(Date.now() + (Number(long.expires_in) || 5_184_000) * 1000).toISOString(), updated_at: new Date().toISOString(),
  });
  if (error) throw new Error("Run supabase/17_social.sql first.");
  return me.username as string | undefined;
}

export async function account() {
  const { data } = await admin().from("social_accounts").select("*").eq("platform", "instagram").maybeSingle();
  if (!data) return null;
  // Token bijna verlopen: verlengen (kan zolang het nog geldig is).
  if (data.expires_at && Date.parse(data.expires_at) - Date.now() < 7 * 864e5) {
    try {
      const r = await json(await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(data.token)}`));
      data.token = r.access_token;
      data.expires_at = new Date(Date.now() + (Number(r.expires_in) || 5_184_000) * 1000).toISOString();
      await admin().from("social_accounts").update({ token: data.token, expires_at: data.expires_at, updated_at: new Date().toISOString() }).eq("platform", "instagram");
    } catch (e) {
      console.error("ig refresh", e);
    }
  }
  return data as { account_id: string; username: string | null; token: string; expires_at: string | null };
}

// Stap 1: Reel-container maken (Instagram haalt de video zelf op).
export async function createReel(videoUrl: string, caption: string) {
  const a = await account();
  if (!a) throw new Error("Connect Instagram first.");
  const body = new URLSearchParams({ media_type: "REELS", video_url: videoUrl, caption: caption.slice(0, 2200), share_to_feed: "true", access_token: a.token });
  const d = await json(await fetch(`${GRAPH}/${a.account_id}/media`, { method: "POST", body }));
  return d.id as string;
}

// Stap 2: klaar? Dan publiceren. Geeft "pending" | "published" | fout.
export async function publishIfReady(containerId: string) {
  const a = await account();
  if (!a) throw new Error("Connect Instagram first.");
  const st = await json(await fetch(`${GRAPH}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(a.token)}`));
  if (st.status_code === "ERROR" || st.status_code === "EXPIRED") throw new Error(`Instagram couldn't process the video (${st.status ?? st.status_code}). Use an MP4 from Chrome or Safari.`);
  if (st.status_code !== "FINISHED") return { state: "pending" as const };
  const pub = await json(await fetch(`${GRAPH}/${a.account_id}/media_publish`, { method: "POST", body: new URLSearchParams({ creation_id: containerId, access_token: a.token }) }));
  return { state: "published" as const, mediaId: pub.id as string };
}
