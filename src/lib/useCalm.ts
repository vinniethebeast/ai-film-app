"use client";

import { useSyncExternalStore } from "react";

// true als de kijker minder beweging wil (systeeminstelling) of data spaart: dan geen autoplay-voorproefjes.
const Q = "(prefers-reduced-motion: reduce)";
type Conn = { saveData?: boolean };
function calm() {
  if (typeof window === "undefined") return false;
  const c = (navigator as Navigator & { connection?: Conn }).connection;
  return window.matchMedia(Q).matches || Boolean(c?.saveData);
}
function subscribe(cb: () => void) {
  const m = window.matchMedia(Q);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
}
export const useCalm = () => useSyncExternalStore(subscribe, calm, () => false);
