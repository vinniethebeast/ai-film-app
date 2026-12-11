import { cacheLife } from "next/cache";
import { SUPABASE_ANON_KEY, SUPABASE_URL } from "@/lib/supabase/config";
import { runtime } from "@/lib/episodes";

// Openbare gegevens voor Google en link-previews (WhatsApp, Facebook, X), 1 uur gecachet.
type Scene = { status?: string; url?: string; still?: string; seconds?: number };
export type SeoVideo = {
  id: string; title: string; description: string | null; theme: string | null; created_at: string; views: number | null;
  video_url: string | null; series_id: string | null; season: number | null; episode: number | null; scenes: Scene[] | null;
  profiles: { name: string | null; handle: string | null } | null;
};
export type SeoSeries = { id: string; title: string; description: string | null; created_at: string };

async function rest<T>(path: string): Promise<T[]> {
  try {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
    });
    if (!r.ok) return [];
    return (await r.json()) as T[];
  } catch {
    return [];
  }
}

const VCOLS = "id,title,description,theme,created_at,views,video_url,series_id,season,episode,scenes,profiles(name,handle)";
const okId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function seoVideo(id: string) {
  "use cache";
  cacheLife("hours");
  if (!okId(id)) return null;
  return (await rest<SeoVideo>(`videos?id=eq.${id}&status=eq.klaar&select=${VCOLS}`))[0] ?? null;
}

export async function seoSeries(id: string) {
  "use cache";
  cacheLife("hours");
  if (!okId(id)) return null;
  const s = (await rest<SeoSeries>(`series?id=eq.${id}&select=id,title,description,created_at`))[0];
  if (!s) return null;
  const eps = await rest<SeoVideo>(`videos?series_id=eq.${id}&status=eq.klaar&select=${VCOLS}&order=season.asc,episode.asc`);
  return { ...s, eps };
}

export async function seoAll() {
  "use cache";
  cacheLife("hours");
  const [videos, series] = await Promise.all([
    rest<SeoVideo>(`videos?status=eq.klaar&select=${VCOLS}&order=created_at.desc&limit=1000`),
    rest<SeoSeries>(`series?select=id,title,description,created_at&order=created_at.desc&limit=500`),
  ]);
  return { videos, series };
}

export const stillOf = (v: Pick<SeoVideo, "scenes">) => (v.scenes ?? []).find((s) => s.status === "klaar" && s.still)?.still ?? null;
export const firstClip = (v: Pick<SeoVideo, "scenes" | "video_url">) => (v.scenes ?? []).find((s) => s.status === "klaar" && s.url)?.url ?? v.video_url;
export const lengthOf = (v: SeoVideo) => Math.round(runtime(v));
export const describe = (v: SeoVideo) =>
  (v.description?.trim() || `${v.theme ?? "AI"} ${v.series_id ? "episode" : "film"} by ${v.profiles?.name || v.profiles?.handle || "a Seedreel creator"}. Watch free on Seedreel.`).slice(0, 300);

export type SeoMaker = { id: string; name: string | null; handle: string; bio: string | null; avatar_url: string | null };

// Makersprofiel (/@handle): naam, bio, foto en aantal films voor link-previews.
export async function seoMaker(handle: string) {
  "use cache";
  cacheLife("hours");
  if (!/^[a-z0-9_.-]{2,30}$/i.test(handle)) return null;
  const p = (await rest<SeoMaker>(`profiles?handle=eq.${encodeURIComponent(handle)}&banned_at=is.null&select=id,name,handle,bio,avatar_url`))[0];
  if (!p) return null;
  const films = await rest<SeoVideo>(`videos?user_id=eq.${p.id}&status=eq.klaar&select=${VCOLS}&order=views.desc&limit=12`);
  return { ...p, films };
}
