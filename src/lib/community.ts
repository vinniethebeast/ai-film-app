"use client";

import { getSupabase } from "./supabase/client";
import type { PlayItem } from "@/components/EpisodePlayer";

export type CommunityVideo = {
  id: string;
  title: string;
  theme: string;
  description: string | null;
  prompt: string;
  model: string;
  status: "concept" | "bezig" | "klaar" | "mislukt";
  video_url: string | null;
  views: number;
  created_at: string;
  user_id: string;
  series_id: string | null;
  season: number | null;
  episode: number | null;
  challenge_id?: string | null;
  scenes?: { id?: string; prompt: string; seconds: number; status: string; url?: string; still?: string }[];
  quality?: string;
  cost_usd?: number;
  studio?: { music_url?: string; music_prompt?: string; look?: "film" | "schoon"; style?: string; archived?: boolean };
  profiles: { name: string | null; handle: string | null; level: string; socials?: { tiktok?: string; instagram?: string; youtube?: string } | null } | null;
};

// "*" zodat oudere databases zonder nieuwe kolommen ook blijven werken
const cols = "*,profiles(*)";

export async function latestVideos(limit = 20) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("videos").select(cols).eq("status", "klaar").order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as unknown as CommunityVideo[];
}

export async function getCommunityVideo(id: string) {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("videos").select(cols).eq("id", id).maybeSingle();
  return data as unknown as CommunityVideo | null;
}

export async function myVideos(userId: string) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("videos").select(cols).eq("user_id", userId).order("created_at", { ascending: false });
  return (data ?? []) as unknown as CommunityVideo[];
}

export const makerName = (v: CommunityVideo) => v.profiles?.name || v.profiles?.handle || "New maker";

export type PublicProfile = { id: string; handle: string; name: string | null; bio: string | null; level: string; banned_at?: string | null; socials?: { tiktok?: string; instagram?: string; youtube?: string } | null };

export async function profileByHandle(handle: string) {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("profiles").select("*").eq("handle", handle).maybeSingle();
  return data as PublicProfile | null;
}

export async function videosFromHandles(handles: string[], limit = 30) {
  const sb = getSupabase();
  if (!sb || handles.length === 0) return [];
  const { data: ps } = await sb.from("profiles").select("id").in("handle", handles);
  const ids = (ps ?? []).map((p) => p.id);
  if (!ids.length) return [];
  const { data } = await sb.from("videos").select(cols).eq("status", "klaar").in("user_id", ids).order("created_at", { ascending: false }).limit(limit);
  return (data ?? []) as unknown as CommunityVideo[];
}

export type Series = { id: string; user_id: string; title: string; description: string | null; created_at: string };

export async function seriesOfUser(userId: string) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("series").select("id,user_id,title,description,created_at").eq("user_id", userId).order("created_at");
  return (data ?? []) as Series[];
}

export async function getSeries(id: string) {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("series").select("id,user_id,title,description,created_at,profiles(*)").eq("id", id).maybeSingle();
  return data as unknown as (Series & { profiles: { name: string | null; handle: string | null; socials?: { tiktok?: string; instagram?: string; youtube?: string } | null } | null }) | null;
}

export async function videosOfSeries(id: string) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("videos").select(cols).eq("series_id", id).eq("status", "klaar").order("season").order("episode");
  return (data ?? []) as unknown as CommunityVideo[];
}

export async function createSeries(title: string, description = "") {
  const sb = getSupabase();
  if (!sb) return { error: "Not connected" };
  const { data, error } = await sb.from("series").insert({ title, description }).select("id,user_id,title,description,created_at").single();
  return error ? { error: error.message } : { data: data as Series };
}

export async function moveToSeries(videoId: string, seriesId: string | null, season: number | null, episode: number | null) {
  const sb = getSupabase();
  if (!sb) return "Not connected";
  const { error } = await sb.from("videos").update({ series_id: seriesId, season, episode }).eq("id", videoId);
  return error?.message ?? null;
}

// Episode Challenge-inzendingen (alternatieve afleveringen) van een lijst challenges.
export async function challengeVideos(challengeIds: string[]) {
  const sb = getSupabase();
  if (!sb || !challengeIds.length) return [];
  const { data } = await sb.from("videos").select(cols).in("challenge_id", challengeIds).eq("status", "klaar").order("created_at");
  return (data ?? []) as unknown as CommunityVideo[];
}

export const epLabel = (v: Pick<CommunityVideo, "season" | "episode">) =>
  v.season && v.episode ? `S${v.season} · E${v.episode}` : "";

// Alle klare scène-URL's op volgorde (oude films: alleen video_url)
export const sceneUrls = (v: Pick<CommunityVideo, "scenes" | "video_url">) => {
  const urls = (v.scenes ?? []).filter((s) => s.status === "klaar" && s.url).map((s) => s.url!);
  return urls.length ? urls : v.video_url ? [v.video_url] : [];
};

// Voor de speler: een film/aflevering als lijst clips met lengte.
export function toPlayItem(v: CommunityVideo): PlayItem {
  const sc = (v.scenes ?? []).filter((s) => s.status === "klaar" && s.url);
  return {
    id: v.id,
    title: v.title,
    label: epLabel(v) || undefined,
    scenes: sc.length ? sc.map((s) => ({ url: s.url!, seconds: Number(s.seconds) || 8 })) : v.video_url ? [{ url: v.video_url, seconds: 8 }] : [],
    music: v.studio?.music_url,
    look: v.studio?.look,
    poster: sc[0]?.still,
  };
}

export type Character = { id: string; series_id: string; user_id: string; name: string; look: string; voice: string | null; image_url: string | null; voice_only?: boolean };

export async function charactersOf(seriesId: string) {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.from("characters").select("*").eq("series_id", seriesId).order("created_at");
  return (data ?? []) as Character[];
}
