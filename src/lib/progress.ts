"use client";

import { useSyncExternalStore } from "react";

// Verder kijken: per film/aflevering de laatste plek (in dit apparaat, zonder account).
type Entry = { t: number; total: number; at: number };
const KEY = "sr_progress";
const MAX = 40;

function all(): Record<string, Entry> {
  if (typeof window === "undefined") return {};
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function saveProgress(id: string, t: number, total: number) {
  const m = all();
  // Bijna af = gezien: uit de lijst.
  if (t < 10 || total - t < 15) {
    if (!m[id]) return;
    delete m[id];
  } else m[id] = { t: Math.round(t), total: Math.round(total), at: Date.now() };
  const keep = Object.entries(m).sort((a, b) => b[1].at - a[1].at).slice(0, MAX);
  localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(keep)));
}

export function forgetProgress(id: string) {
  const m = all();
  if (!m[id]) return;
  delete m[id];
  localStorage.setItem(KEY, JSON.stringify(m));
}

export const progressOf = (id: string) => all()[id] ?? null;

// Nieuwste eerst.
export const inProgress = () => Object.entries(all()).sort((a, b) => b[1].at - a[1].at).map(([id, e]) => ({ id, ...e }));

// true zodra we in de browser draaien (zonder setState in een effect).
const noop = () => () => {};
export const useMounted = () => useSyncExternalStore(noop, () => true, () => false);
