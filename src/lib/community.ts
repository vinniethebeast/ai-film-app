"use client";

import { getSupabase } from "./supabase/client";

export type CommunityVideo = {
  id: string;
  title: string;
  theme: string;
  description: string | null;
  prompt: string;
  model: string;
  status: "bezig" | "klaar" | "mislukt";
  video_url: string | null;
  views: number;
  created_at: string;
  user_id: string;
  profiles: { name: string | null; handle: string | null; level: string } | null;
};

const cols = "id,title,theme,description,prompt,model,status,video_url,views,created_at,user_id,profiles(name,handle,level)";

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

export const makerName = (v: CommunityVideo) => v.profiles?.name || v.profiles?.handle || "Nieuwe maker";

export type PublicProfile = { id: string; handle: string; name: string | null; bio: string | null; level: string };

export async function profileByHandle(handle: string) {
  const sb = getSupabase();
  if (!sb) return null;
  const { data } = await sb.from("profiles").select("id,handle,name,bio,level").eq("handle", handle).maybeSingle();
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
