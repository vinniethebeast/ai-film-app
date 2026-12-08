"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLazyCatalog } from "@/lib/catalog";
import { genreSlug } from "@/lib/genres";

export const chip = (on: boolean) =>
  `flex shrink-0 items-center gap-1 rounded-full border px-3.5 py-1 text-[13px] font-semibold transition ${
    on ? "border-white bg-white text-black" : "border-white/35 bg-black/20 text-neutral-100 hover:border-white/70"
  }`;

function Chevron({ open }: { open: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

// Genres-menu: uitklapmenu op desktop, schuifpaneel van onderen op mobiel. Alleen genres met inhoud.
export default function GenreMenu({ variant, current, active }: { variant: "desktop" | "mobile"; current: string | null; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [cat, want] = useLazyCatalog();
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => {
      if (variant === "desktop" && !box.current?.contains(e.target as Node)) setOpen(false);
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    if (variant === "mobile") document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
      if (variant === "mobile") document.body.style.overflow = "";
    };
  }, [open, variant]);

  const toggle = () => {
    want();
    setOpen((o) => !o);
  };
  const close = () => setOpen(false);
  const genres = cat?.genres ?? null;
  const label = current ?? "Genres";

  const items = (cls: (on: boolean) => string) =>
    genres === null
      ? Array.from({ length: 6 }, (_, i) => <span key={i} className="h-10 animate-pulse rounded-md bg-white/5" />)
      : genres.map(({ genre, count }) => (
          <Link key={genre} href={`/genre/${genreSlug(genre)}`} onClick={close} className={cls(genre === current)}>
            <span>{genre}</span>
            <span className="text-xs font-normal text-neutral-500">{count}</span>
          </Link>
        ));

  if (variant === "desktop")
    return (
      <div ref={box} className="relative" onMouseEnter={want}>
        <button
          onClick={toggle}
          aria-expanded={open}
          aria-haspopup="true"
          className={`relative flex items-center gap-1 ${
            active ? "font-semibold text-white after:absolute after:inset-x-0 after:-bottom-1.5 after:h-0.5 after:rounded-full after:bg-[#C6FF3D]" : "text-neutral-300 hover:text-white"
          }`}
        >
          {label} <Chevron open={open} />
        </button>
        {open && (
          <div className="absolute left-1/2 top-full z-50 mt-4 w-[26rem] -translate-x-1/2 rounded-xl border border-white/10 bg-neutral-950/95 p-3 shadow-2xl shadow-black/60 backdrop-blur-md">
            <p className="px-2 pb-2 text-xs font-bold uppercase tracking-widest text-neutral-500">Browse by genre</p>
            <div className="grid grid-cols-2 gap-0.5">
              {items((on) => `flex items-center justify-between rounded-md px-3 py-2 hover:bg-white/10 ${on ? "font-semibold text-[#C6FF3D]" : "text-neutral-200"}`)}
            </div>
            {genres?.length === 0 && <p className="px-2 py-2 text-sm text-neutral-400">Nothing here yet.</p>}
            <div className="mt-2 flex gap-4 border-t border-white/10 px-2 pt-2.5 text-sm">
              <Link href="/series" onClick={close} className="text-neutral-300 hover:text-white">All series</Link>
              <Link href="/films" onClick={close} className="text-neutral-300 hover:text-white">All films</Link>
            </div>
          </div>
        )}
      </div>
    );

  return (
    <>
      <button onClick={toggle} aria-expanded={open} aria-haspopup="dialog" className={chip(active)}>
        {label} <Chevron open={open} />
      </button>
      {open &&
        createPortal(
          <div className="fixed inset-0 z-[60] md:hidden" role="dialog" aria-modal="true" aria-label="Genres">
            <button aria-label="Close" className="absolute inset-0 bg-black/70" onClick={close} />
            <div className="absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-2xl border-t border-white/10 bg-neutral-900 px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-2xl">
              <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/25" />
              <div className="mb-3 flex items-center justify-between">
                <p className="text-lg font-black">Genres</p>
                <button onClick={close} className="rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">Close</button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {items((on) => `flex items-center justify-between rounded-lg px-4 py-3 font-semibold active:bg-white/15 ${on ? "bg-[#C6FF3D] text-black" : "bg-white/5 text-neutral-100"}`)}
              </div>
              {genres?.length === 0 && <p className="py-2 text-sm text-neutral-400">Nothing here yet.</p>}
              <div className="mt-4 grid grid-cols-2 gap-2 text-sm">
                <Link href="/series" onClick={close} className="rounded-lg border border-white/15 px-4 py-2.5 text-center font-semibold">All series</Link>
                <Link href="/films" onClick={close} className="rounded-lg border border-white/15 px-4 py-2.5 text-center font-semibold">All films</Link>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
