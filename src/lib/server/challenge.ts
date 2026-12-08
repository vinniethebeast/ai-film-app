import "server-only";
import { admin } from "./admin";
import { scoreVideos, type VideoRow } from "./awards";
import type { Challenge, ChallengeView, Entry } from "@/lib/challenge";

// Alle (gepubliceerde) inzendingen van een challenge, gerangschikt op de stemmen tijdens de challenge.
export async function challengeEntries(c: Challenge): Promise<Entry[]> {
  const { data } = await admin()
    .from("videos")
    .select("*,profiles(name,handle)")
    .eq("challenge_id", c.id)
    .eq("status", "klaar")
    .limit(500);
  const visible = (data ?? []).filter((v) => !v.hidden_at) as unknown as VideoRow[];
  const scored = await scoreVideos(visible, c.starts_at, c.vote_until, true);
  const vetoed = new Set(c.vetoed ?? []);
  return scored
    .map((s) => ({
      video_id: s.video_id,
      user_id: s.user_id,
      title: s.title,
      maker: s.maker,
      handle: s.handle,
      video_url: s.video_url,
      created_at: s.created_at,
      votes: s.votes,
      avg: s.avg,
      expert: s.expert,
      likes: s.likes,
      views: s.views,
      score: s.score,
      vetoed: vetoed.has(s.video_id),
    }))
    .sort((a, b) => Number(a.vetoed) - Number(b.vetoed) || b.score - a.score);
}

export async function getChallenge(id: string) {
  const { data } = await admin().from("challenges").select("*").eq("id", id).maybeSingle();
  return (data as Challenge | null) ?? null;
}

// Huidige challenge: lopend > eerstvolgend > laatst afgesloten.
export async function currentChallenge(now = Date.now()) {
  const { data } = await admin().from("challenges").select("*").order("starts_at", { ascending: false }).limit(24);
  const list = (data ?? []) as Challenge[];
  const iso = new Date(now).toISOString();
  return (
    list.find((c) => c.starts_at <= iso && iso < c.vote_until && !c.closed_at) ??
    [...list].reverse().find((c) => c.starts_at > iso) ??
    list.find((c) => c.starts_at <= iso) ??
    null
  );
}

export async function challengeView(c: Challenge): Promise<ChallengeView> {
  const [{ data: series }, entries] = await Promise.all([
    admin().from("series").select("id,title,description,user_id").eq("id", c.series_id).maybeSingle(),
    challengeEntries(c),
  ]);
  return {
    challenge: c,
    series: (series as ChallengeView["series"]) ?? null,
    entries,
    winner: entries.find((e) => e.video_id === c.winner_video_id) ?? null,
  };
}

// Maakt een inzending de canon-aflevering van de serie en kent "Series of the Month" toe aan de maker.
export async function setWinner(c: Challenge, videoId: string, by: "auto" | "admin") {
  const db = admin();
  const { data: v } = await db.from("videos").select("id,user_id").eq("id", videoId).eq("challenge_id", c.id).eq("status", "klaar").maybeSingle();
  if (!v) return { error: "That film isn't an entry of this challenge." };
  if (c.winner_video_id && c.winner_video_id !== videoId) {
    // Eerdere keuze terugzetten naar alternatieve aflevering.
    await db.from("videos").update({ series_id: null, season: null, episode: null }).eq("id", c.winner_video_id).eq("challenge_id", c.id);
  }
  const up = await db.from("videos").update({ series_id: c.series_id, season: c.season, episode: c.episode }).eq("id", videoId);
  if (up.error) return { error: up.error.message };
  await db.from("challenges").update({ winner_video_id: videoId, picked_by: by }).eq("id", c.id);
  await db.from("awards").upsert(
    { kind: "series_month", period: c.month, video_id: videoId, series_id: c.series_id, user_id: v.user_id, picked_by: by, created_at: new Date().toISOString() },
    { onConflict: "kind,period" },
  );
  return { ok: true };
}

// Cron: sluit challenges waarvan de stemweek voorbij is. Geen keuze van de beheerder = #1 wint.
export async function closeChallenges(now = new Date()) {
  const db = admin();
  const { data } = await db.from("challenges").select("*").is("closed_at", null).lte("vote_until", now.toISOString());
  const done: string[] = [];
  for (const c of (data ?? []) as Challenge[]) {
    if (!c.winner_video_id) {
      const win = (await challengeEntries(c)).find((e) => !e.vetoed);
      if (win) {
        const r = await setWinner(c, win.video_id, "auto");
        if ("ok" in r) done.push(`challenge ${c.month}: ${win.title}`);
      }
    }
    await db.from("challenges").update({ closed_at: now.toISOString() }).eq("id", c.id);
  }
  return done;
}
