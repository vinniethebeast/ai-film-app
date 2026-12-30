"use client";

// Catalogus voor de Netflix-achtige indeling: series, films en teasers als kaarten.
// Eén lichte query (alleen nodige kolommen), 60 sec in het geheugen, gedeeld door home, menu en overzichten.
import { useCallback, useEffect, useState } from "react";
import { getSupabase } from "./supabase/client";
import { videos as demoVideos, getMaker, posterSrc, videoSrc } from "./data";
import { countsAsEpisode, readyScenes, runtime } from "./episodes";
import { GENRES } from "./genres";

export type Kind = "series" | "film" | "episode" | "teaser";

export type Title = {
  key: string;
  id: string;
  kind: Kind;
  title: string;
  description: string;
  genre: string;
  href: string; // series: seriepagina, anders de kijkpagina
  playHref: string;
  poster?: string;
  preview?: string;
  maker: string;
  makerHandle?: string;
  makerHref?: string;
  views: number;
  created: number;
  fresh?: boolean; // < 7 dagen oud
  runtime: number; // seconden; series: alle volle afleveringen samen
  episodes?: number; // series: volle afleveringen
  teasers?: number; // series: teasers die nog gemaakt moeten worden
  label?: string; // "S1 · E2"
  seriesId?: string;
  seriesTitle?: string;
  rating?: number; // alleen voorbeeldfilms
  demo?: boolean;
  saveId?: string; // id voor Mijn lijst
};

export type Catalog = {
  series: Title[];
  films: Title[];
  teasers: Title[]; // teasers waarvan de aflevering nog niet bestaat: kijkers stemmen
  all: Title[]; // series + films
  byVideo: Record<string, Title>;
  genres: { genre: string; count: number }[];
};

type Profile = { name: string | null; handle: string | null } | null;
export type Row = {
  id: string;
  title: string;
  theme: string | null;
  description: string | null;
  video_url: string | null;
  views: number | null;
  created_at: string;
  series_id: string | null;
  season: number | null;
  episode: number | null;
  challenge_id?: string | null;
  scenes?: { status?: string; url?: string; seconds?: number; still?: string }[] | null;
  profiles: Profile;
};
export type SeriesRow = { id: string; title: string; description: string | null; created_at: string; profiles?: Profile };

const COLS = "id,title,theme,description,video_url,views,created_at,series_id,season,episode,challenge_id,scenes,profiles(name,handle)";

// Echte titels eerst, voorbeeldfilms achteraan.
export const byPopular = (a: Title, b: Title) => Number(!!a.demo) - Number(!!b.demo) || b.views - a.views || b.created - a.created;
export const byNewest = (a: Title, b: Title) => Number(!!a.demo) - Number(!!b.demo) || b.created - a.created;

const makerOf = (p: Profile) => p?.name || p?.handle || "New maker";
const posterOf = (r: Row) => readyScenes(r.scenes).find((s) => s.still)?.still;
const previewOf = (r: Row) => readyScenes(r.scenes)[0]?.url ?? r.video_url ?? undefined;
const labelOf = (r: Row) => (r.season && r.episode ? `S${r.season} · E${r.episode}` : undefined);
const episodeKey = (r: Row) => `${r.season ?? 1}:${r.episode ?? 0}`;

function videoTitle(r: Row, now: number, series?: SeriesRow): Title {
  const created = Date.parse(r.created_at) || 0;
  const handle = r.profiles?.handle ?? undefined;
  return {
    key: `v:${r.id}`,
    id: r.id,
    kind: r.series_id ? (countsAsEpisode(r) ? "episode" : "teaser") : "film",
    title: r.title,
    description: r.description ?? "",
    genre: r.theme || "Experimental",
    href: `/v/${r.id}`,
    playHref: `/v/${r.id}`,
    poster: posterOf(r),
    preview: previewOf(r),
    maker: makerOf(r.profiles),
    makerHandle: handle,
    makerHref: handle ? `/m/${handle}` : undefined,
    views: r.views ?? 0,
    created,
    fresh: now - created < 7 * 864e5,
    runtime: runtime(r),
    label: labelOf(r),
    seriesId: r.series_id ?? undefined,
    seriesTitle: series?.title,
    saveId: r.id,
  };
}

// Voor een losse video die (nog) niet in de catalogus staat, bv. de Film of the Day.
export const titleOfVideo = (v: unknown) => videoTitle(v as Row, Date.now());

function mostCommon(list: string[]) {
  const n: Record<string, number> = {};
  list.forEach((x) => (n[x] = (n[x] ?? 0) + 1));
  return Object.entries(n).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "Experimental";
}

// Seriekaart uit de serie en haar video's (ook gebruikt door de seriepagina). null als er nog niets is.
export function seriesCard(s: SeriesRow, list: Row[], now = Date.now()) {
  const eps = [...list].sort((a, b) => (a.season ?? 1) - (b.season ?? 1) || (a.episode ?? 0) - (b.episode ?? 0));
  if (!eps.length) return null;
  const full = eps.filter((e) => countsAsEpisode(e));
  const made = new Set(full.map(episodeKey));
  const open = eps.filter((e) => !countsAsEpisode(e) && !made.has(episodeKey(e)));
  const cover = full[0] ?? eps[0];
  const created = Math.max(...eps.map((e) => Date.parse(e.created_at) || 0));
  const p = s.profiles ?? cover.profiles;
  const handle = p?.handle ?? undefined;
  const card: Title = {
    key: `s:${s.id}`,
    id: s.id,
    kind: "series",
    title: s.title,
    description: s.description || cover.description || "",
    genre: mostCommon(eps.map((e) => e.theme || "Experimental")),
    href: `/serie/${s.id}`,
    playHref: `/v/${cover.id}`,
    poster: posterOf(cover) ?? eps.map(posterOf).find(Boolean),
    preview: previewOf(cover),
    maker: makerOf(p),
    makerHandle: handle,
    makerHref: handle ? `/m/${handle}` : undefined,
    views: eps.reduce((t, e) => t + (e.views ?? 0), 0),
    created,
    fresh: now - created < 7 * 864e5,
    runtime: full.reduce((t, e) => t + runtime(e), 0),
    episodes: full.length,
    teasers: open.length,
    label: full.length ? undefined : labelOf(cover),
    saveId: `s:${s.id}`, // series in Mijn lijst (saves.video_id is vrije tekst)
  };
  return { card, full, open };
}

function demoTitles(now: number): Title[] {
  return demoVideos.map((v) => {
    const m = getMaker(v.maker);
    const created = now - v.uploadedDaysAgo * 864e5;
    return {
      key: `d:${v.id}`,
      id: v.id,
      kind: "film",
      title: v.title,
      description: v.description,
      genre: v.theme,
      href: `/watch/${v.id}`,
      playHref: `/watch/${v.id}`,
      poster: posterSrc(v),
      preview: videoSrc(v),
      maker: m?.name ?? v.maker,
      makerHandle: v.maker,
      makerHref: `/maker/${v.maker}`,
      views: v.views,
      created,
      runtime: v.durationSec,
      rating: v.publiek,
      demo: true,
      saveId: v.id,
    };
  });
}

async function fetchRows(): Promise<{ vids: Row[]; series: SeriesRow[] }> {
  const sb = getSupabase();
  if (!sb) return { vids: [], series: [] };
  const vq = (cols: string) => sb.from("videos").select(cols).eq("status", "klaar").order("created_at", { ascending: false }).limit(200);
  const sq = (cols: string) => sb.from("series").select(cols).limit(300);
  const [v, s] = await Promise.all([vq(COLS), sq("id,title,description,created_at,profiles(name,handle)")]);
  // Terugval als een kolom of koppeling (nog) ontbreekt
  const vids = v.error ? (await vq("*,profiles(*)")).data : v.data;
  const series = s.error ? (await sq("id,title,description,created_at")).data : s.data;
  return { vids: (vids ?? []) as unknown as Row[], series: (series ?? []) as unknown as SeriesRow[] };
}

async function build(): Promise<Catalog> {
  const now = Date.now();
  let rows: { vids: Row[]; series: SeriesRow[] } = { vids: [], series: [] };
  try {
    // Hangt de database (slecht netwerk), dan na 12 s door met wat er is i.p.v. eindeloos laden.
    rows = await Promise.race([fetchRows(), new Promise<never>((_, rej) => setTimeout(() => rej(new Error("timeout")), 12_000))]);
  } catch {}

  const byVideo: Record<string, Title> = {};
  const perSeries = new Map<string, Row[]>();
  for (const r of rows.vids) {
    if (!r.series_id) continue;
    if (!perSeries.has(r.series_id)) perSeries.set(r.series_id, []);
    perSeries.get(r.series_id)!.push(r);
  }

  const series: Title[] = [];
  const teasers: Title[] = [];
  for (const s of rows.series) {
    const eps = perSeries.get(s.id) ?? [];
    perSeries.delete(s.id);
    const c = seriesCard(s, eps, now);
    if (!c) continue;
    eps.forEach((e) => (byVideo[e.id] = videoTitle(e, now, s)));
    series.push(c.card);
    byVideo[`s:${s.id}`] = c.card;
    c.open.forEach((e) => teasers.push(byVideo[e.id]));
  }
  // Video's van een serie die niet (meer) zichtbaar is: wel vindbaar voor Mijn lijst
  perSeries.forEach((eps) => eps.forEach((e) => (byVideo[e.id] = videoTitle(e, now))));

  const films: Title[] = [];
  for (const r of rows.vids) {
    if (r.series_id) continue;
    const t = videoTitle(r, now);
    byVideo[r.id] = t;
    if (!r.challenge_id) films.push(t);
  }
  const demo = demoTitles(now);
  demo.forEach((t) => (byVideo[t.id] = t));
  films.push(...demo);

  series.sort(byPopular);
  films.sort(byPopular);
  teasers.sort(byNewest);
  const all = [...series, ...films].sort(byPopular);

  const count: Record<string, number> = {};
  all.forEach((t) => (count[t.genre] = (count[t.genre] ?? 0) + 1));
  const order = [...GENRES, ...Object.keys(count).filter((g) => !(GENRES as readonly string[]).includes(g)).sort()];
  const genres = order.filter((g) => count[g]).map((genre) => ({ genre, count: count[genre] }));

  return { series, films, teasers, all, byVideo, genres };
}

let cache: { at: number; p: Promise<Catalog> } | null = null;
let ready: Catalog | null = null;

export function loadCatalog() {
  // Lege catalogus (bv. na een time-out) niet een hele minuut vasthouden.
  const empty = ready && !ready.all.some((t) => !t.demo);
  if (!cache || Date.now() - cache.at > (empty ? 10_000 : 60_000)) {
    const p = build().then((c) => (ready = c));
    cache = { at: Date.now(), p };
  }
  return cache.p;
}

// Laadt bij het tonen. Bij terug-navigeren staat de vorige catalogus er meteen.
export function useCatalog() {
  const [cat, setCat] = useState<Catalog | null>(() => ready);
  useEffect(() => {
    let alive = true;
    loadCatalog().then((c) => alive && setCat(c));
    return () => {
      alive = false;
    };
  }, []);
  return cat;
}

// Laadt pas als erom gevraagd wordt (bv. als het genremenu opent).
export function useLazyCatalog() {
  const [cat, setCat] = useState<Catalog | null>(() => ready);
  const want = useCallback(() => {
    loadCatalog().then(setCat);
  }, []);
  return [cat, want] as const;
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
