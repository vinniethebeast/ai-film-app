"use client";

import { getSupabase } from "./supabase/client";
import type { Award } from "./awards";
import { rankedFilms } from "./featured";

export async function awardsWhere(col: "user_id" | "video_id" | "series_id", id: string): Promise<Award[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("awards").select("*").eq(col, id).order("created_at", { ascending: false });
  return (data ?? []) as Award[];
}

export async function latestAward(kind: Award["kind"]): Promise<Award | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("awards").select("*").eq("kind", kind).order("period", { ascending: false }).limit(1).maybeSingle();
  return (data as Award | null) ?? null;
}

// Hall of Fame: all-time top 10 films (min. 3 beoordelingen) en top 5 series.
let hof: Promise<{ films: Set<string>; series: Set<string> }> | null = null;
export function hallOfFame() {
  hof ??= rankedFilms(500).then((r) => {
    const rated = r.filter((x) => x.s.stemmen >= 3);
    const films = new Set(rated.slice(0, 10).map((x) => x.v.id));
    const per: Record<string, { t: number; n: number }> = {};
    rated.forEach((x) => {
      if (!x.v.series_id) return;
      const s = (per[x.v.series_id] ??= { t: 0, n: 0 });
      s.t += x.score;
      s.n++;
    });
    const series = new Set(Object.entries(per).sort((a, b) => b[1].t / b[1].n - a[1].t / a[1].n).slice(0, 5).map(([id]) => id));
    return { films, series };
  });
  return hof;
}

// Alle winnaars (video_id → prijs), één keer per bezoek opgehaald: voor een 🏆 op de kaarten.
let winners: Promise<Map<string, Award["kind"]>> | null = null;
export function winnerMap() {
  winners ??= (async () => {
    const sb = getSupabase();
    const m = new Map<string, Award["kind"]>();
    if (!sb) return m;
    const { data } = await sb.from("awards").select("video_id,series_id,kind").order("created_at", { ascending: false }).limit(500);
    // Sleutel = video-id, of de serie-id voor Series of the Month.
    for (const a of (data ?? []) as { video_id: string | null; series_id: string | null; kind: Award["kind"] }[]) {
      const key = a.kind === "series_month" ? a.series_id : a.video_id;
      if (key && !m.has(key)) m.set(key, a.kind);
    }
    return m;
  })().catch(() => new Map());
  return winners;
}
