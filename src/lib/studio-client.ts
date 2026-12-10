"use client";

import { getSupabase } from "./supabase/client";

export type StudioScene = {
  id: string;
  image_prompt: string;
  prompt: string;
  seconds: number;
  engine?: "h3" | "kling4" | "veo" | "kling";
  stills: string[];
  still?: string;
  status: "leeg" | "bezig" | "klaar" | "mislukt";
  url?: string;
  audio_url?: string;
};

// Eigen personage van een losse film (zonder serie).
export type FilmCharacter = { id: string; name: string; look: string; voice: string | null; image_url: string | null; voice_only?: boolean; from_photo?: boolean };

export type Draft = {
  id: string;
  title: string;
  theme: string;
  description: string | null;
  status: string;
  series_id: string | null;
  season?: number | null;
  episode?: number | null;
  video_url?: string | null;
  budget?: { limit: number; left: number };
  scenes: StudioScene[];
  studio: {
    music_prompt?: string; music_url?: string; look?: "film" | "schoon"; style?: string; format?: "16:9" | "9:16";
    look_line?: string; voices?: Record<string, string>; storyboard_ok?: boolean;
    cast?: FilmCharacter[];
    props?: { name: string; image_url: string }[]; // vaste objecten/locaties: naam in de beeldtekst → dit beeld als referentie
  };
  bible?: { look_line?: string; voices?: Record<string, string>; music_url?: string; music_prompt?: string };
  cost_usd: number;
  challenge_id?: string | null;
  challenge?: {
    id: string; month: string; brief: string; series_id: string; series_title: string; series_description: string | null;
    season: number; episode: number; starts_at: string; submit_until: string;
  } | null;
};

// Roept de studio-API aan met je login. Geeft { data } of { error }.
// timeoutMs: na zoveel ms afbreken met een nette fout (de knop blijft dan nooit hangen op "Thinking…").
export async function studioApi<T = unknown>(path: string, method = "GET", body?: unknown, timeoutMs?: number): Promise<{ data?: T; error?: string }> {
  try {
    const { data } = await getSupabase()!.auth.getSession();
    const r = await fetch(`/api/studio${path}`, {
      method,
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
    const j = await r.json().catch(() => ({ error: r.status === 504 ? "It took too long. Try again." : "Something went wrong." }));
    return r.ok ? { data: j as T } : { error: j.error ?? "Something went wrong." };
  } catch (e) {
    const name = (e as { name?: string })?.name;
    return { error: name === "TimeoutError" || name === "AbortError" ? "It took too long. Try again." : "No connection. Check your internet and try again." };
  }
}

// Upload (multipart) naar de studio-API met je login.
export async function studioUpload<T = unknown>(path: string, form: FormData): Promise<{ data?: T; error?: string }> {
  const { data } = await getSupabase()!.auth.getSession();
  const r = await fetch(`/api/studio${path}`, { method: "POST", headers: { authorization: `Bearer ${data.session?.access_token}` }, body: form, cache: "no-store" });
  const j = await r.json().catch(() => ({ error: "Something went wrong." }));
  return r.ok ? { data: j as T } : { error: j.error ?? "Something went wrong." };
}
