import "server-only";
import { NextResponse } from "next/server";
import { admin, userFromRequest, missingKeys, DAILY_BUDGET_USD } from "./admin";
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
};

// Controleert login, toegang en eigenaarschap. Geeft de draft terug of een foutantwoord.
export async function loadDraft(req: Request, id: string): Promise<{ draft: Draft } | { error: NextResponse }> {
  if (missingKeys().length) return { error: NextResponse.json({ error: "Generator is nog niet ingesteld." }, { status: 503 }) };
  const user = await userFromRequest(req);
  if (!user) return { error: NextResponse.json({ error: "Log eerst in." }, { status: 401 }) };
  if (!canCreate(user.id)) return { error: NextResponse.json({ error: "De studio is binnenkort beschikbaar." }, { status: 403 }) };
  const { data } = await admin()
    .from("videos")
    .select("id,user_id,title,theme,description,status,series_id,scenes,studio,cost_usd")
    .eq("id", id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!data) return { error: NextResponse.json({ error: "Niet gevonden." }, { status: 404 }) };
  return { draft: { ...data, scenes: data.scenes ?? [], studio: data.studio ?? {}, cost_usd: Number(data.cost_usd) } as Draft };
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
