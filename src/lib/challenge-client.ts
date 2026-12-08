"use client";

import { getSupabase } from "./supabase/client";
import type { ChallengeView } from "./challenge";

export type PastChallenge = { id: string; month: string; series_title: string; winner_video_id: string | null; winner_title: string | null; winner_maker: string | null };
export type UpcomingChallenge = { id: string; month: string; series_id: string; brief: string; starts_at: string };
export type ChallengeResponse = { view: ChallengeView | null; past: PastChallenge[]; upcoming: UpcomingChallenge[] };

export async function fetchChallenge(id?: string | null): Promise<ChallengeResponse> {
  const r = await fetch(`/api/challenges${id ? `?id=${encodeURIComponent(id)}` : ""}`, { cache: "no-store" }).catch(() => null);
  const j = r ? await r.json().catch(() => null) : null;
  return { view: j?.view ?? null, past: j?.past ?? [], upcoming: j?.upcoming ?? [] };
}

// Beheerder-acties met login.
export async function challengeAdmin(path: string, body: unknown): Promise<{ error?: string; [k: string]: unknown }> {
  const { data } = await getSupabase()!.auth.getSession();
  const r = await fetch(`/api/challenges${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
    body: JSON.stringify(body),
  });
  return r.json().catch(() => ({ error: "Something went wrong." }));
}
