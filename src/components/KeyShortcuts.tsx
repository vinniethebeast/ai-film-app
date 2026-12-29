"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

const KEYS: [string, string][] = [
  ["/", "Search"],
  ["Space or K", "Play / pause"],
  ["F", "Fullscreen"],
  ["M", "Mute"],
  ["← →", "Previous / next scene"],
  ["J / L", "Back / forward 10 s"],
  ["Shift + N", "Next episode"],
  ["0 – 9", "Jump to 0–90%"],
  ["Ctrl/⌘ + S", "Save (Studio)"],
  ["?", "Show these shortcuts"],
];

// "/" opent zoeken (zoals YouTube/GitHub), "?" toont alle sneltoetsen; niet tijdens typen in een tekstveld.
export default function KeyShortcuts() {
  const router = useRouter();
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") return setHelp(false);
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, select, [contenteditable='true']")) return;
      if (e.key === "/") {
        e.preventDefault();
        setHelp(false);
        router.push("/search");
      } else if (e.key === "?") {
        e.preventDefault();
        setHelp((h) => !h);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [router]);
  if (!help) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Keyboard shortcuts" onClick={() => setHelp(false)}
      className="fixed inset-0 z-[150] flex items-center justify-center bg-black/70 p-4">
      <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm rounded-xl bg-neutral-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Keyboard shortcuts</h2>
          <button onClick={() => setHelp(false)} aria-label="Close" className="text-neutral-400 hover:text-white">✕</button>
        </div>
        <dl className="mt-4 space-y-2 text-sm">
          {KEYS.map(([k, what]) => (
            <div key={k} className="flex items-center justify-between gap-4">
              <dt><kbd className="rounded border border-white/20 bg-neutral-800 px-2 py-0.5 font-mono text-xs">{k}</kbd></dt>
              <dd className="text-neutral-300">{what}</dd>
            </div>
          ))}
        </dl>
      </div>
    </div>
  );
}
