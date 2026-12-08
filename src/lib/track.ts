"use client";

import { getSupabase } from "./supabase/client";
import { SITE_URL } from "./site";

// Lichte groei-tracking: bezoeken, bron (?ref=&by=), shares en aanmeldingen.
const clip = (s: string | null | undefined, n: number) => (s ? s.slice(0, n) : null);

export function anonId() {
  if (typeof window === "undefined") return null;
  let id = localStorage.getItem("dr_anon");
  if (!id) {
    id = crypto.randomUUID();
    localStorage.setItem("dr_anon", id);
  }
  return id;
}

export function firstSource(): { ref: string | null; by: string | null } {
  if (typeof window === "undefined") return { ref: null, by: null };
  try {
    return JSON.parse(localStorage.getItem("dr_src") ?? "{}");
  } catch {
    return { ref: null, by: null };
  }
}

export async function track(
  type: string,
  data: { target?: string; platform?: string; ref?: string | null; by?: string | null } = {},
) {
  const sb = getSupabase();
  if (!sb || typeof window === "undefined") return;
  const { data: u } = await sb.auth.getSession();
  await sb.from("events").insert({
    type: clip(type, 30),
    anon_id: anonId(),
    user_id: u.session?.user.id ?? null,
    path: clip(location.pathname, 200),
    ref: clip(data.ref ?? null, 40),
    by_handle: clip(data.by ?? null, 20),
    target: clip(data.target ?? null, 80),
    platform: clip(data.platform ?? null, 20),
  });
}

// Bij elke paginaweergave: bron onthouden (eerste bezoek wint) en een bezoek loggen.
export function captureVisit() {
  const q = new URLSearchParams(location.search);
  const ref = q.get("ref");
  const by = q.get("by");
  if ((ref || by) && !localStorage.getItem("dr_src")) {
    localStorage.setItem("dr_src", JSON.stringify({ ref: clip(ref, 40), by: clip(by, 20) }));
  }
  const first = !sessionStorage.getItem("dr_session");
  if (first) sessionStorage.setItem("dr_session", "1");
  if (first || ref || by) {
    track("visit", { ref: ref ?? (document.referrer ? new URL(document.referrer).hostname : "direct"), by });
  }
}

// Na inloggen: bron op het profiel zetten en een aanmelding loggen (eenmalig).
export async function attachSource(userId: string, createdAt: string) {
  if (localStorage.getItem("dr_src_done") === userId) return;
  localStorage.setItem("dr_src_done", userId);
  const isNew = Date.now() - new Date(createdAt).getTime() < 60 * 60 * 1000;
  if (!isNew) return;
  const { ref, by } = firstSource();
  const sb = getSupabase();
  if (!sb) return;
  if (ref || by) await sb.from("profiles").update({ ref, ref_by: by }).eq("id", userId);
  track("signup", { ref, by });
}

export const shareUrl = (path: string, platform: string, by?: string | null) => {
  const u = new URL(path, SITE_URL);
  u.searchParams.set("ref", platform);
  if (by) u.searchParams.set("by", by);
  return u.toString();
};
