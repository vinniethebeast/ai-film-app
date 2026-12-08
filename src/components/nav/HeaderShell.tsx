"use client";

import { useSyncExternalStore, type ReactNode } from "react";

const onScroll = (cb: () => void) => {
  window.addEventListener("scroll", cb, { passive: true });
  return () => window.removeEventListener("scroll", cb);
};

// Kopbalk: doorzichtig bovenaan (over de billboard heen), donker zodra je scrolt.
export default function HeaderShell({ children }: { children: ReactNode }) {
  const solid = useSyncExternalStore(onScroll, () => window.scrollY > 8, () => false);
  return (
    <header
      className={`sticky top-0 z-40 transition-[background-color,box-shadow] duration-300 ${
        solid ? "bg-neutral-950/90 shadow-[0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-md" : "bg-gradient-to-b from-black/75 via-black/35 to-transparent"
      }`}
    >
      {children}
    </header>
  );
}
