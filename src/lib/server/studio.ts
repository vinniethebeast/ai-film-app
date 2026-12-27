import "server-only";
import { NextResponse } from "next/server";
import { creditBalance } from "./credits";
import { admin, isBanned, userFromRequest, missingKeys, DAILY_BUDGET_USD } from "./admin";
import { canCreate } from "@/lib/creators";
import type { Character } from "./cast";
import { engineOf, type Engine } from "@/lib/models";
import { termsGate } from "./legal";

export type StudioScene = {
  id: string;
  image_prompt: string; // wat staat er op het beeld
  prompt: string; // wat beweegt er / wie zegt wat
  seconds: number;
  engine?: Engine;
  stills: string[];
  still?: string;
  status: "leeg" | "bezig" | "klaar" | "mislukt";
  request_id?: string;
  endpoint?: string;
  url?: string;
  audio_url?: string; // vaste stem (voice-over of lipsync)
};

// spend: logboek [unix-seconden, usd] voor het dagbudget (ook als een project meerdere dagen loopt).
// look_line: vaste stijlregel onder elk beeld. voices: personage → stem-id. storyboard_ok: beelden goedgekeurd, dan pas animeren.
export type StudioMeta = {
  music_prompt?: string; music_url?: string; look?: "film" | "schoon"; style?: string; format?: "16:9" | "9:16"; spend?: [number, number][];
  look_line?: string; voices?: Record<string, string>; storyboard_ok?: boolean;
  cast?: (Character & { id?: string; consent_at?: string; from_photo?: boolean })[]; // eigen personages van een losse film (geen serie)
  archived?: boolean; // concept weggegooid door de maker (blijft bestaan voor kosten)
  trash?: StudioScene[]; // laatst verwijderde scènes met beelden/clip (ongedaan maken, max 3)
  props?: { name: string; image_url: string }[]; // vaste objecten/locaties (bv. hetzelfde schip): een beeld uit dit project als referentie
};

export type Draft = {
  id: string;
  user_id: string;
  title: string;
  theme: string;
  description: string | null;
  status: string;
  series_id: string | null;
  season: number | null;
  episode: number | null;
  video_url: string | null;
  scenes: StudioScene[];
  studio: StudioMeta;
  cost_usd: number;
  challenge_id?: string | null;
  challenge?: DraftChallenge | null;
};

// Een inzending voor de Episode Challenge gebruikt de vaste cast en briefing van de challenge-serie.
export type DraftChallenge = {
  id: string;
  month: string;
  brief: string;
  series_id: string;
  series_title: string;
  series_description: string | null;
  season: number;
  episode: number;
  starts_at: string;
  submit_until: string;
};

// Van welke serie komt de vaste cast? Eigen serie, of de serie van de challenge.
export const castSeriesId = (d: Draft) => d.series_id ?? d.challenge?.series_id ?? null;

export async function draftChallenge(challengeId: string): Promise<DraftChallenge | null> {
  const { data } = await admin().from("challenges")
    .select("id,month,brief,series_id,season,episode,starts_at,submit_until,series(title,description)")
    .eq("id", challengeId).maybeSingle();
  if (!data) return null;
  const s = data.series as unknown as { title: string; description: string | null } | null;
  return {
    id: data.id, month: data.month, brief: data.brief, series_id: data.series_id, season: data.season, episode: data.episode,
    starts_at: data.starts_at, submit_until: data.submit_until, series_title: s?.title ?? "Series", series_description: s?.description ?? null,
  };
}

// Controleert login, toegang en eigenaarschap. Geeft de draft terug of een foutantwoord.
export async function loadDraft(req: Request, id: string): Promise<{ draft: Draft } | { error: NextResponse }> {
  if (missingKeys().length) return { error: NextResponse.json({ error: "The generator isn't set up yet." }, { status: 503 }) };
  const user = await userFromRequest(req);
  if (!user) return { error: NextResponse.json({ error: "Log in first." }, { status: 401 }) };
  if (!(await mayCreate(user.id))) return { error: NextResponse.json({ error: "The studio opens soon." }, { status: 403 }) };
  if (await isBanned(user.id)) return { error: NextResponse.json({ error: "Your account is blocked." }, { status: 403 }) };
  const terms = termsGate(user);
  if (terms) return { error: terms };
  const { data } = await admin()
    .from("videos")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return { error: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  const challenge = data.challenge_id ? await draftChallenge(data.challenge_id) : null;
  // Films uit de snelle maker (of heel oude films) krijgen studio-scènes met vaste id's, zodat ze te bewerken zijn.
  let scenes = (Array.isArray(data.scenes) ? data.scenes : []) as Record<string, unknown>[];
  if (!scenes.length && data.video_url) scenes = [{ prompt: data.prompt ?? "", seconds: 8, status: "klaar", url: data.video_url }];
  const norm = scenes.map(normScene);
  if (data.status !== "bezig" && norm.some((s, i) => s.id !== scenes[i].id || !Array.isArray(scenes[i].stills))) {
    await admin().from("videos").update({ scenes: norm }).eq("id", id);
  }
  return {
    draft: {
      id: data.id, user_id: data.user_id, title: data.title, theme: data.theme, description: data.description, status: data.status,
      series_id: data.series_id ?? null, season: data.season ?? null, episode: data.episode ?? null, video_url: data.video_url ?? null,
      scenes: norm, studio: data.studio ?? {}, cost_usd: Number(data.cost_usd),
      challenge_id: data.challenge_id ?? null, challenge,
    } as Draft,
  };
}

const STATUSES = ["leeg", "bezig", "klaar", "mislukt"];
export function normScene(s: Record<string, unknown>): StudioScene {
  const url = typeof s.url === "string" ? s.url : undefined;
  return {
    ...(s as Partial<StudioScene>),
    id: typeof s.id === "string" && s.id ? s.id : sceneId(),
    image_prompt: String(s.image_prompt ?? ""),
    prompt: String(s.prompt ?? ""),
    seconds: Number(s.seconds) || 8,
    engine: engineOf(typeof s.engine === "string" ? s.engine : undefined),
    stills: Array.isArray(s.stills) ? (s.stills as string[]) : [],
    status: (STATUSES.includes(String(s.status)) ? s.status : url ? "klaar" : "leeg") as StudioScene["status"],
    url,
  };
}

// Challenge-inzendingen liggen vast zodra het inzenden sluit (eerlijk stemmen).
export function editLock(d: Draft) {
  if (d.status === "bezig") return NextResponse.json({ error: "This film is still being made. Edit it when it’s done." }, { status: 409 });
  if (d.challenge && d.status === "klaar" && Date.now() >= Date.parse(d.challenge.submit_until))
    return NextResponse.json({ error: "Challenge entries can’t be changed after submissions close." }, { status: 403 });
  return null;
}

type Row = { scenes: StudioScene[]; studio: StudioMeta; cost_usd: number; status: string; video_url: string | null };

// Lezen en direct daarna schrijven, zodat gelijktijdige acties (pollen, autosave, batch) elkaars werk niet wissen.
// Lezen-wijzigen-schrijven met optimistische lock (studio.rev): parallelle calls (bv. 4-beelden-batch) overschrijven
// elkaar niet meer; bij een botsing opnieuw lezen en de wijziging opnieuw toepassen.
export async function patchDraft(id: string, fn: (row: Row) => Record<string, unknown>) {
  const db = admin();
  for (let attempt = 0; ; attempt++) {
    const { data } = await db.from("videos").select("scenes,studio,cost_usd,status,video_url").eq("id", id).maybeSingle();
    if (!data) return null;
    const row: Row = {
      scenes: ((data.scenes ?? []) as Record<string, unknown>[]).map(normScene), studio: (data.studio ?? {}) as StudioMeta,
      cost_usd: Number(data.cost_usd || 0), status: data.status, video_url: data.video_url ?? null,
    };
    const rev = Number((row.studio as { rev?: unknown }).rev) || 0;
    const patch = fn(row);
    const studio = { ...((patch.studio as StudioMeta | undefined) ?? row.studio), rev: rev + 1 };
    let q = db.from("videos").update({ ...patch, studio }).eq("id", id);
    q = rev ? q.eq("studio->>rev", String(rev)) : q.is("studio->rev", null);
    const { data: done, error } = await q.select("id");
    if (error) throw new Error(error.message);
    if (done?.length) return { ...row, ...patch, studio } as Row;
    if (attempt >= 8) throw new Error("busy: concurrent edits");
    await new Promise((r) => setTimeout(r, 80 + Math.random() * 220));
  }
}

// Kosten op het project zetten én in het logboek voor het dagbudget.
export function withCost(row: Row, usd: number) {
  const now = Math.floor(Date.now() / 1000);
  const spend = [...(row.studio.spend ?? []).filter(([t]) => now - t < 3 * 86400), [now, Number(usd.toFixed(3))] as [number, number]].slice(-500);
  return { cost_usd: Number((row.cost_usd + usd).toFixed(2)), studio: { ...row.studio, spend } };
}

// Een gepubliceerde film volgt zijn scènes: eerste klare scène = omslag.
export function syncPublished(status: string, scenes: StudioScene[]) {
  if (status !== "klaar") return {};
  const ready = scenes.filter((s) => s.status === "klaar" && s.url);
  if (!ready.length) return {};
  return { video_url: ready[0].url, prompt: ready.map((s) => s.prompt).join("\n\n").slice(0, 1500) || "Studio" };
}

// Uitgegeven in de laatste 24 uur: studio-projecten via hun logboek (ook als ze dagen lopen),
// films uit de snelle maker via hun startdatum.
export async function spentToday(userId: string) {
  const since = Date.now() - 24 * 3600 * 1000;
  const { data } = await admin().from("videos").select("cost_usd,created_at,studio,status").eq("user_id", userId);
  return (data ?? []).reduce((t, v) => {
    const log = (v.studio as StudioMeta | null)?.spend;
    if (log?.length) return t + log.filter(([s]) => s * 1000 >= since).reduce((a, [, u]) => a + Number(u || 0), 0);
    if (v.status === "mislukt") return t;
    return Date.parse(v.created_at) >= since ? t + Number(v.cost_usd || 0) : t;
  }, 0);
}

// Gratis makers (lijst in creators.ts) hebben een dagbudget; alle anderen betalen met Studio-credits.
export async function budgetLeft(userId: string) {
  if (canCreate(userId)) return DAILY_BUDGET_USD - (await spentToday(userId));
  return (await creditBalance(userId)) ?? 0;
}

// Mag deze gebruiker de Studio gebruiken? Gratis makers, of iemand met credits.
export async function mayCreate(userId: string) {
  return canCreate(userId) || ((await creditBalance(userId)) ?? 0) > 0;
}

export async function seriesCast(seriesId: string | null): Promise<Character[]> {
  if (!seriesId) return [];
  const { data } = await admin().from("characters").select("*").eq("series_id", seriesId);
  return (data ?? []) as Character[];
}

// Alle vaste personages van een project: de cast van de serie plus eigen personages van deze film.
export async function draftCast(d: Draft): Promise<Character[]> {
  return [...(await seriesCast(castSeriesId(d))), ...(d.studio.cast ?? [])];
}

// Namen van personages die van een echte foto komen (voor de misbruikcheck).
export const isPhotoFace = (url?: string | null) => Boolean(url && /-(face|photo)\.jpg$/.test(url));
export const realFaces = (cast: Character[]) => cast.filter((c) => isPhotoFace(c.image_url)).map((c) => c.name);

// Seriebijbel: vaste look, stemmen en serietune uit eerdere afleveringen van dezelfde serie (geen extra tabel nodig).
export async function seriesBible(seriesId: string | null, excludeId: string) {
  if (!seriesId) return {} as { look_line?: string; voices?: Record<string, string>; music_url?: string; music_prompt?: string };
  const { data } = await admin().from("videos").select("id,studio,created_at").eq("series_id", seriesId).neq("id", excludeId).order("created_at", { ascending: true });
  const out: { look_line?: string; voices?: Record<string, string>; music_url?: string; music_prompt?: string } = {};
  for (const v of data ?? []) {
    const st = (v.studio ?? {}) as StudioMeta;
    if (!out.look_line && st.look_line) out.look_line = st.look_line;
    if (st.voices) out.voices = { ...st.voices, ...(out.voices ?? {}) };
    if (!out.music_url && st.music_url) { out.music_url = st.music_url; out.music_prompt = st.music_prompt; }
  }
  return out;
}

export async function saveDraft(id: string, patch: Partial<Pick<Draft, "scenes" | "studio" | "cost_usd" | "title" | "theme" | "description" | "status">> & Record<string, unknown>) {
  return admin().from("videos").update(patch).eq("id", id);
}

// Haalt een bestand van fal.ai op en zet het in onze eigen opslag (fal-links verlopen).
export async function keep(url: string, path: string, contentType: string) {
  const db = admin();
  const file = await fetch(url).then((r) => r.arrayBuffer());
  const up = await db.storage.from("videos").upload(path, file, { contentType, upsert: true });
  return up.error ? url : db.storage.from("videos").getPublicUrl(path).data.publicUrl;
}

export const sceneId = () => Math.random().toString(36).slice(2, 10);
