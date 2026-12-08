"use client";

// Tijdelijke opslag in de browser (localStorage) totdat accounts via Supabase werken.
import { useSyncExternalStore } from "react";

export type Rating = { cijfer: number; deel: Record<string, number> };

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

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...empty, ...JSON.parse(raw) };
  } catch {}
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

export const actions = {
  vote(id: string, v: 1 | -1) {
    const votes = { ...state.votes };
    if (votes[id] === v) delete votes[id];
    else votes[id] = v;
    set({ ...state, votes });
  },
  rate(id: string, r: Rating) {
    set({ ...state, ratings: { ...state.ratings, [id]: r } });
  },
  toggleSave(id: string) {
    const saved = state.saved.includes(id) ? state.saved.filter((x) => x !== id) : [...state.saved, id];
    set({ ...state, saved });
  },
  toggleFollow(handle: string) {
    const following = state.following.includes(handle)
      ? state.following.filter((x) => x !== handle)
      : [...state.following, handle];
    set({ ...state, following });
  },
};
