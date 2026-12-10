"use client";

import { getSupabase } from "./supabase/client";

// Beheerder: gekoppelde accounts en automatisch posten naar Instagram.
async function auth() {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  return { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` };
}
async function call(path: string, init: RequestInit = {}) {
  const r = await fetch(path, { ...init, headers: await auth() });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || d.error) throw new Error(d.error ?? "Something went wrong.");
  return d;
}

export type SocialStatus = { instagram: { configured: boolean; account: { username: string | null; expires_at: string | null } | null }; sql: boolean };
export const socialStatus = () => call("/api/social/status") as Promise<SocialStatus>;
export const connectInstagram = async () => {
  const { url } = await call("/api/social/instagram/start", { method: "POST" });
  location.href = url;
};

// Clip naar opslag, Reel klaarzetten, wachten tot Instagram klaar is, publiceren.
export async function postToInstagram(file: File, caption: string, onStep: (s: string) => void) {
  if (file.type !== "video/mp4") throw new Error("Instagram needs MP4. Make the video in Chrome or Safari.");
  onStep("Uploading…");
  const up = await call("/api/social/upload", { method: "POST", body: JSON.stringify({ type: file.type }) });
  const r = await getSupabase()!.storage.from("videos").uploadToSignedUrl(up.path, up.token, file, { contentType: "video/mp4" });
  if (r.error) throw new Error("Upload failed. Try again.");
  onStep("Sending to Instagram…");
  const { id } = await call("/api/social/instagram/post", { method: "POST", body: JSON.stringify({ url: up.url, caption }) });
  for (let i = 0; i < 60; i++) {
    onStep("Instagram is processing…");
    await new Promise((res) => setTimeout(res, 5000));
    const s = await call(`/api/social/instagram/post?id=${id}`);
    if (s.state === "published") return;
  }
  throw new Error("Instagram is still processing. Check the app in a few minutes.");
}
