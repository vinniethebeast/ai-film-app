import "server-only";
import { admin } from "./admin";
import { dayKey, monthKey, weekKey, type AwardKind, MAIN_AWARD, AWARD_LABEL } from "@/lib/awards";
import { notifyWinner } from "./push";

// Score per film over een periode: sterren (gedempt), kenners zwaarder, duimpjes en kijkers.
export type Candidate = { video_id: string; series_id: string | null; user_id: string; title: string; maker: string; score: number; votes: number; avg: number; expert: number; views: number };

const bayes = (sum: number, n: number, prior = 3, weight = 3) => (sum + prior * weight) / (n + weight);

// Ruwe film-rij zoals we hem uit de database halen.
export type VideoRow = { id: string; series_id: string | null; user_id: string; title: string; views: number; video_url?: string | null; created_at?: string; profiles: unknown };
export type Scored = Candidate & { likes: number; handle: string | null; video_url: string | null; created_at: string };

// Scoort films op beoordelingen binnen een periode. excludeSelf: eigen sterren/duimpjes tellen niet mee.
export async function scoreVideos(vids: VideoRow[], sinceIso: string, untilIso: string, excludeSelf = false): Promise<Scored[]> {
  if (!vids.length) return [];
  const db = admin();
  const ids = vids.map((v) => v.id);
  const owner = new Map(vids.map((v) => [v.id, v.user_id]));
  const [{ data: ratings }, { data: votes }, { data: allRatings }] = await Promise.all([
    db.from("ratings").select("*").in("video_id", ids).gte("created_at", sinceIso).lt("created_at", untilIso),
    db.from("votes").select("video_id,value,user_id").in("video_id", ids),
    db.from("ratings").select("user_id"),
  ]);
  const count: Record<string, number> = {};
  (allRatings ?? []).forEach((r) => (count[r.user_id] = (count[r.user_id] ?? 0) + 1));
  const agg: Record<string, { p: number; n: number; k: number; kn: number; likes: number }> = {};
  ids.forEach((id) => (agg[id] = { p: 0, n: 0, k: 0, kn: 0, likes: 0 }));
  (ratings ?? []).forEach((r) => {
    if (r.hidden_at) return; // door moderator verborgen
    if (excludeSelf && owner.get(r.video_id) === r.user_id) return;
    const a = agg[r.video_id];
    a.p += Number(r.cijfer);
    a.n++;
    if ((count[r.user_id] ?? 0) >= 5) { a.k += Number(r.cijfer); a.kn++; }
  });
  (votes ?? []).forEach((v) => {
    if (excludeSelf && owner.get(v.video_id) === v.user_id) return;
    agg[v.video_id].likes += v.value === 1 ? 1 : 0;
  });
  return vids
    .map((v) => {
      const a = agg[v.id];
      const prof = v.profiles as { name: string | null; handle: string | null } | null;
      const pub = bayes(a.p, a.n);
      const exp = a.kn ? bayes(a.k, a.kn) : pub;
      return {
        video_id: v.id,
        series_id: v.series_id ?? null,
        user_id: v.user_id,
        title: v.title,
        maker: prof?.name || prof?.handle || "maker",
        handle: prof?.handle ?? null,
        video_url: v.video_url ?? null,
        created_at: v.created_at ?? "",
        score: pub + 0.6 * exp + 0.05 * a.likes + 0.15 * Math.log10(1 + Number(v.views)),
        votes: a.n,
        avg: a.n ? a.p / a.n : 0,
        expert: a.kn ? a.k / a.kn : 0,
        likes: a.likes,
        views: Number(v.views),
      };
    })
    .sort((a, b) => b.score - a.score);
}

export async function candidates(sinceIso: string, untilIso = new Date().toISOString(), minVotes = 1): Promise<Candidate[]> {
  const { data: vids } = await admin().from("videos").select("*,profiles(name,handle)").eq("status", "klaar").limit(1000);
  const visible = (vids ?? []).filter((v) => !v.hidden_at) as unknown as VideoRow[];
  return (await scoreVideos(visible, sinceIso, untilIso)).filter((c) => c.votes >= minVotes);
}

// Makers die in de afgelopen 7 dagen al Film of the Day wonnen (max 1 per week).
export async function recentDayWinners(): Promise<Set<string>> {
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const { data } = await admin().from("awards").select("user_id").eq("kind", "day").gte("created_at", since);
  return new Set((data ?? []).map((x) => x.user_id as string));
}

const DAY = 864e5;
export function windowFor(kind: AwardKind, now = new Date()): { period: string; since: Date; until: Date } {
  // Altijd de afgelopen, afgesloten periode.
  if (kind === "day") {
    const until = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const since = new Date(until.getTime() - DAY);
    return { period: dayKey(since), since, until };
  }
  if (kind === "week") {
    const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const until = new Date(today.getTime() - ((today.getUTCDay() + 6) % 7) * DAY); // maandag
    const since = new Date(until.getTime() - 7 * DAY);
    return { period: weekKey(since), since, until };
  }
  const until = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const since = new Date(Date.UTC(until.getUTCFullYear(), until.getUTCMonth() - 1, 1));
  return { period: monthKey(since), since, until };
}

export async function seriesCandidates(since: Date, until: Date) {
  const films = (await candidates(since.toISOString(), until.toISOString(), 1)).filter((c) => c.series_id);
  const by: Record<string, { series_id: string; user_id: string; maker: string; total: number; n: number; votes: number }> = {};
  films.forEach((f) => {
    const s = (by[f.series_id!] ??= { series_id: f.series_id!, user_id: f.user_id, maker: f.maker, total: 0, n: 0, votes: 0 });
    s.total += f.score;
    s.n++;
    s.votes += f.votes;
  });
  return Object.values(by)
    .map((s) => ({ ...s, score: s.total / s.n + 0.1 * Math.log2(1 + s.n) }))
    .sort((a, b) => b.score - a.score);
}

// Kent automatisch de prijzen toe voor afgesloten periodes die nog geen winnaar hebben.
export async function autoAward(now = new Date()) {
  const db = admin();
  const done: string[] = [];
  // Film of the Day alleen als dat de hoofdprijs is (schakelaar MAIN_AWARD).
  for (const kind of (MAIN_AWARD === "day" ? ["day", "week", "month"] : ["week", "month"]) as ("day" | "week" | "month")[]) {
    const w = windowFor(kind, now);
    const { data: exists } = await db.from("awards").select("id").eq("kind", kind).eq("period", w.period).maybeSingle();
    if (exists) continue;
    let list = await candidates(w.since.toISOString(), w.until.toISOString(), 1);
    if (kind === "day") {
      const recent = await recentDayWinners();
      list = list.filter((c) => !recent.has(c.user_id));
    }
    const win = list[0];
    if (!win) continue;
    const { error } = await db.from("awards").insert({ kind, period: w.period, video_id: win.video_id, user_id: win.user_id });
    if (!error) {
      done.push(`${kind} ${w.period}: ${win.title}`);
      if (kind === MAIN_AWARD) await notifyWinner(win.video_id, AWARD_LABEL[kind].label).catch(() => 0);
    }
  }
  const m = windowFor("month", now);
  const { data: sm } = await db.from("awards").select("id").eq("kind", "series_month").eq("period", m.period).maybeSingle();
  if (!sm) {
    const win = (await seriesCandidates(m.since, m.until))[0];
    if (win) {
      const { error } = await db.from("awards").insert({ kind: "series_month", period: m.period, series_id: win.series_id, user_id: win.user_id });
      if (!error) done.push(`series_month ${m.period}`);
    }
  }
  return done;
}
