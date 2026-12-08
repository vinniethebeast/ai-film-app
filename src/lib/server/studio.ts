import "server-only";
import { NextResponse } from "next/server";
import { admin, isBanned, userFromRequest, missingKeys, DAILY_BUDGET_USD } from "./admin";
import { canCreate } from "@/lib/creators";
import type { Character } from "./cast";

export type StudioScene = {
  id: string;
  image_prompt: string; // wat staat er op het beeld
  prompt: string; // wat beweegt er / wie zegt wat
  seconds: number;
  engine?: "veo" | "kling";
  stills: string[];
  still?: string;
  status: "leeg" | "bezig" | "klaar" | "mislukt";
  request_id?: string;
  endpoint?: string;
  url?: string;
};

export type StudioMeta = { music_prompt?: string; music_url?: string; look?: "film" | "schoon"; style?: string };

export type Draft = {
  id: string;
  user_id: string;
  title: string;
  theme: string;
  description: string | null;
  status: string;
  series_id: string | null;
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
  if (!canCreate(user.id)) return { error: NextResponse.json({ error: "The studio opens soon." }, { status: 403 }) };
  if (await isBanned(user.id)) return { error: NextResponse.json({ error: "Your account is blocked." }, { status: 403 }) };
  const { data } = await admin()
    .from("videos")
    .select("*")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return { error: NextResponse.json({ error: "Not found." }, { status: 404 }) };
  const challenge = data.challenge_id ? await draftChallenge(data.challenge_id) : null;
  return {
    draft: {
      id: data.id, user_id: data.user_id, title: data.title, theme: data.theme, description: data.description, status: data.status,
      series_id: data.series_id ?? null, scenes: data.scenes ?? [], studio: data.studio ?? {}, cost_usd: Number(data.cost_usd),
      challenge_id: data.challenge_id ?? null, challenge,
    } as Draft,
  };
}

// Past het dagbudget toe (films en concepten die in de laatste 24 uur zijn begonnen).
export async function budgetLeft(userId: string) {
  const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
  const { data } = await admin().from("videos").select("cost_usd").eq("user_id", userId).gte("created_at", since);
  const spent = (data ?? []).reduce((t, r) => t + Number(r.cost_usd || 0), 0);
  return DAILY_BUDGET_USD - spent;
}

export async function seriesCast(seriesId: string | null): Promise<Character[]> {
  if (!seriesId) return [];
  const { data } = await admin().from("characters").select("*").eq("series_id", seriesId);
  return (data ?? []) as Character[];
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
