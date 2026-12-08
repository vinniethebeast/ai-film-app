"use client";

import { getSupabase } from "./supabase/client";
import type { CreatorStats } from "./levels";

export type VideoStats = { likes: number; dislikes: number; publiek: number; kenner: number; stemmen: number };

// Haalt duimpjes en cijfers op voor een lijst video's. Kenners = kijkers met 5+ beoordelingen.
export async function statsForVideos(ids: string[], excludeUser?: string) {
  const sb = getSupabase();
  const out: Record<string, VideoStats> = {};
  ids.forEach((id) => (out[id] = { likes: 0, dislikes: 0, publiek: 0, kenner: 0, stemmen: 0 }));
  if (!sb || !ids.length) return out;

  const [{ data: votes }, { data: ratings }] = await Promise.all([
    sb.from("votes").select("video_id,value,user_id").in("video_id", ids),
    sb.from("ratings").select("video_id,cijfer,user_id").in("video_id", ids),
  ]);
  for (const v of votes ?? []) {
    if (v.user_id === excludeUser) continue;
    if (v.value === 1) out[v.video_id].likes++;
    else out[v.video_id].dislikes++;
  }
  const raters = Array.from(new Set((ratings ?? []).map((r) => r.user_id)));
  const experts = new Set<string>();
  if (raters.length) {
    const { data: all } = await sb.from("ratings").select("user_id").in("user_id", raters);
    const count: Record<string, number> = {};
    (all ?? []).forEach((r) => (count[r.user_id] = (count[r.user_id] ?? 0) + 1));
    Object.entries(count).forEach(([u, n]) => n >= 5 && experts.add(u));
  }
  const sums: Record<string, { p: number; k: number; kn: number }> = {};
  for (const r of ratings ?? []) {
    if (r.user_id === excludeUser) continue;
    const s = (sums[r.video_id] ??= { p: 0, k: 0, kn: 0 });
    s.p += r.cijfer;
    out[r.video_id].stemmen++;
    if (experts.has(r.user_id)) { s.k += r.cijfer; s.kn++; }
  }
  for (const [id, s] of Object.entries(sums)) {
    out[id].publiek = out[id].stemmen ? s.p / out[id].stemmen : 0;
    out[id].kenner = s.kn ? s.k / s.kn : 0;
  }
  return out;
}

export async function followerCount(handle: string) {
  const sb = getSupabase();
  if (!sb) return 0;
  const { count } = await sb.from("follows").select("user_id", { count: "exact", head: true }).eq("maker_handle", handle);
  return count ?? 0;
}

export async function creatorStats(videos: { id: string; views: number }[], handle: string | null) {
  const per = await statsForVideos(videos.map((v) => v.id));
  const followers = handle ? await followerCount(handle) : 0;
  const all = Object.values(per);
  const ratings = all.reduce((s, v) => s + v.stemmen, 0);
  const stats: CreatorStats = {
    films: videos.length,
    views: videos.reduce((s, v) => s + v.views, 0),
    followers,
    likes: all.reduce((s, v) => s + v.likes, 0),
    ratings,
    avg: ratings ? all.reduce((s, v) => s + v.publiek * v.stemmen, 0) / ratings : 0,
  };
  return { stats, per };
}
