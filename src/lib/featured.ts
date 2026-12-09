"use client";

import { getSupabase } from "./supabase/client";
import { getCommunityVideo, latestVideos, type CommunityVideo } from "./community";
import { latestAward } from "./awards-client";
import { MAIN_AWARD } from "./awards";
import { statsForVideos, type VideoStats } from "./stats";

export type Ranked = { v: CommunityVideo; s: VideoStats; score: number };

// Gewogen score: gemiddelde sterren (met demping bij weinig stemmen) + duimpjes + kijkers.
const scoreOf = (v: CommunityVideo, s: VideoStats) =>
  (s.publiek * s.stemmen + 3 * 3) / (s.stemmen + 3) + 0.05 * (s.likes - s.dislikes) + 0.2 * Math.log10(1 + v.views);

export async function rankedFilms(limit = 100): Promise<Ranked[]> {
  const vids = await latestVideos(limit);
  const stats = await statsForVideos(vids.map((v) => v.id));
  return vids
    .map((v) => ({ v, s: stats[v.id], score: scoreOf(v, stats[v.id]) }))
    .sort((a, b) => b.score - a.score);
}

// Film of the Day/Week: best beoordeeld in de afgelopen periode, anders de best scorende film.
export async function filmOfTheDay(days = 1): Promise<Ranked | null> {
  const ranked = await rankedFilms();
  if (!ranked.length) return null;
  const sb = getSupabase();
  if (sb) {
    const since = new Date(Date.now() - days * 864e5).toISOString();
    const { data } = await sb.from("ratings").select("video_id,cijfer").gte("created_at", since).limit(2000);
    const agg = new Map<string, { sum: number; n: number }>();
    (data ?? []).forEach((r) => {
      const a = agg.get(r.video_id as string) ?? { sum: 0, n: 0 };
      a.sum += Number(r.cijfer);
      a.n += 1;
      agg.set(r.video_id as string, a);
    });
    const today = ranked
      .filter((x) => agg.has(x.v.id))
      .map((x) => {
        const a = agg.get(x.v.id)!;
        return { x, d: (a.sum + 3 * 3) / (a.n + 3) + 0.1 * a.n };
      })
      .sort((a, b) => b.d - a.d)[0];
    if (today) return today.x;
  }
  return ranked[0];
}

// Gekozen/toegekende winnaar van de hoofdprijs (nu: week), anders de automatische keuze.
export async function currentFilmOfTheDay(): Promise<Ranked | null> {
  const a = await latestAward(MAIN_AWARD);
  const v = a?.video_id ? await getCommunityVideo(a.video_id) : null;
  if (v && v.status === "klaar") return { v, s: (await statsForVideos([v.id]))[v.id], score: 0 };
  return filmOfTheDay(MAIN_AWARD === "day" ? 1 : 7);
}
