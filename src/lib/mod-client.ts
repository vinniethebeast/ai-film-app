"use client";

import { getSupabase } from "./supabase/client";
import { ADMIN_ID } from "./creators";

export const isAdminId = (id?: string | null) => id === ADMIN_ID;

async function token() {
  const { data } = await getSupabase()!.auth.getSession();
  return data.session?.access_token;
}

// Moderatie-actie (alleen beheerder). Geeft een foutmelding terug of null.
export async function modAction(body: Record<string, unknown>): Promise<string | null> {
  const r = await fetch("/api/moderation", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${await token()}` },
    body: JSON.stringify(body),
  }).catch(() => null);
  if (!r) return "Something went wrong.";
  const j = await r.json().catch(() => ({}));
  return r.ok ? null : j.error ?? "Something went wrong.";
}

export async function modOverview(q = "") {
  const r = await fetch(`/api/moderation${q ? `?q=${encodeURIComponent(q)}` : ""}`, {
    headers: { authorization: `Bearer ${await token()}` },
    cache: "no-store",
  });
  return r.json();
}
