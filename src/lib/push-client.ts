"use client";

import { getSupabase } from "./supabase/client";
import { VAPID_PUBLIC_KEY } from "./push-config";
import { track } from "./track";

// Web push in de browser. iPhone/iPad: alleen als de app op het beginscherm staat (iOS 16.4+).
export type PushState = "unsupported" | "ios-install" | "denied" | "off" | "on";
const KEY = "sr_push_series";

const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = () => window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export function pushSupport(): "ok" | "unsupported" | "ios-install" {
  if (typeof window === "undefined") return "unsupported";
  if (isIos() && !standalone()) return "ios-install";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

const followed = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    return [];
  }
};

export function seriesState(seriesId: string): PushState {
  const s = pushSupport();
  if (s !== "ok") return s;
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && followed().includes(seriesId) ? "on" : "off";
}

function b64ToBytes(b64: string) {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function subscription() {
  const reg = (await navigator.serviceWorker.getRegistration("/")) ?? (await navigator.serviceWorker.register("/sw.js", { scope: "/" }));
  await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ?? reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID_PUBLIC_KEY) });
}

// Aan of uit voor een serie. Geeft de nieuwe stand terug.
export async function setSeriesPush(seriesId: string, on: boolean): Promise<PushState> {
  if (on && (await Notification.requestPermission()) !== "granted") return "denied";
  const sub = await subscription();
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  const r = await fetch("/api/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(data.session ? { Authorization: `Bearer ${data.session.access_token}` } : {}) },
    body: JSON.stringify({ sub: sub.toJSON(), seriesId, off: !on }),
  });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error ?? "Could not turn on notifications.");
  const list = followed().filter((x) => x !== seriesId);
  localStorage.setItem(KEY, JSON.stringify(on ? [...list, seriesId] : list));
  track(on ? "push_on" : "push_off", { target: `serie:${seriesId}` });
  return on ? "on" : "off";
}
