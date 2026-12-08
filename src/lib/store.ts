"use client";

// Tijdelijke opslag in de browser (localStorage) totdat accounts via Supabase werken.
import { useSyncExternalStore } from "react";
import { getSupabase } from "./supabase/client";

export type Rating = { cijfer: number; deel: Record<string, number>; comment: string };

type State = {
  votes: Record<string, 1 | -1>;
  ratings: Record<string, Rating>;
  saved: string[];
  following: string[];
};

const KEY = "deepreel-v1";
const empty: State = { votes: {}, ratings: {}, saved: [], following: [] };
let state: State = empty;
let loaded = false;
const listeners = new Set<() => void>();

let userId: string | null = null;

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...empty, ...JSON.parse(raw) };
  } catch {}
  getSupabase()?.auth.onAuthStateChange((_e, session) => {
    const id = session?.user.id ?? null;
    if (id === userId) return;
    userId = id;
    if (id) setTimeout(() => syncFromAccount(id), 0);
  });
}

// Bij inloggen: zet wat je zonder account deed in je account en haal alles op.
async function syncFromAccount(id: string) {
  const sb = getSupabase();
  if (!sb) return;
  const local = state;
  await Promise.all([
    sb.from("votes").upsert(Object.entries(local.votes).map(([video_id, value]) => ({ user_id: id, video_id, value }))),
    sb.from("saves").upsert(local.saved.map((video_id) => ({ user_id: id, video_id }))),
    sb.from("follows").upsert(local.following.map((maker_handle) => ({ user_id: id, maker_handle }))),
  ]);
  const [v, r, sv, f] = await Promise.all([
    sb.from("votes").select("video_id,value").eq("user_id", id),
    sb.from("ratings").select("video_id,cijfer,deel,comment").eq("user_id", id),
    sb.from("saves").select("video_id").eq("user_id", id),
    sb.from("follows").select("maker_handle").eq("user_id", id),
  ]);
  if (v.error || r.error || sv.error || f.error) return;
  set({
    votes: Object.fromEntries(v.data.map((x) => [x.video_id, x.value])),
    ratings: Object.fromEntries(r.data.map((x) => [x.video_id, { cijfer: x.cijfer, deel: x.deel, comment: x.comment }])),
    saved: sv.data.map((x) => x.video_id),
    following: f.data.map((x) => x.maker_handle),
  });
}

function remote(fn: (sb: NonNullable<ReturnType<typeof getSupabase>>, id: string) => PromiseLike<unknown>) {
  const sb = getSupabase();
  if (sb && userId) fn(sb, userId);
}

function set(next: State) {
  state = next;
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStore() {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => empty,
  );
}

export const isLoggedIn = () => Boolean(userId);

export const actions = {
  vote(id: string, v: 1 | -1) {
    const votes = { ...state.votes };
    const removing = votes[id] === v;
    if (removing) delete votes[id];
    else votes[id] = v;
    set({ ...state, votes });
    remote((sb, u) =>
      removing
        ? sb.from("votes").delete().match({ user_id: u, video_id: id })
        : sb.from("votes").upsert({ user_id: u, video_id: id, value: v }),
    );
  },
  // Beoordelen kan alleen met account (het is een openbare comment).
  async rate(id: string, r: Rating): Promise<string | null> {
    const sb = getSupabase();
    if (!sb || !userId) return "Log in to leave a review.";
    const { error } = await sb
      .from("ratings")
      .upsert({ user_id: userId, video_id: id, cijfer: r.cijfer, deel: r.deel, comment: r.comment, created_at: new Date().toISOString() });
    if (error) return error.code === "42501" ? "Your account is blocked." : "Saving failed. Try again.";
    set({ ...state, ratings: { ...state.ratings, [id]: r } });
    return null;
  },

  toggleSave(id: string) {
    const has = state.saved.includes(id);
    const saved = has ? state.saved.filter((x) => x !== id) : [...state.saved, id];
    set({ ...state, saved });
    remote((sb, u) =>
      has ? sb.from("saves").delete().match({ user_id: u, video_id: id }) : sb.from("saves").upsert({ user_id: u, video_id: id }),
    );
  },
  toggleFollow(handle: string) {
    const has = state.following.includes(handle);
    const following = has ? state.following.filter((x) => x !== handle) : [...state.following, handle];
    set({ ...state, following });
    remote((sb, u) =>
      has
        ? sb.from("follows").delete().match({ user_id: u, maker_handle: handle })
        : sb.from("follows").upsert({ user_id: u, maker_handle: handle }),
    );
  },
};
