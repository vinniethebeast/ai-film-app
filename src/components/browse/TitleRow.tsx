"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Title } from "@/lib/catalog";
import TitleCard, { ROW_CARD } from "./TitleCard";

// Links gelijk met de rest van de pagina (max-w-7xl), rechts lopen de kaarten door tot de schermrand.
const GUTTER = "px-4 md:px-[max(2rem,calc((100%_-_80rem)/2_+_2rem))]";
const SNAP = "scroll-px-4 md:scroll-px-[max(2rem,calc((100%_-_80rem)/2_+_2rem))]";

function Arrow({ dir, onClick }: { dir: 1 | -1; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-label={dir === 1 ? "Scroll right" : "Scroll left"}
      className={`absolute inset-y-2 z-10 hidden w-10 items-center justify-center bg-neutral-950/70 text-white opacity-0 transition hover:bg-neutral-950/90 focus-visible:opacity-100 group-hover/row:opacity-100 md:flex lg:w-12 ${dir === 1 ? "right-0" : "left-0"}`}
    >
      <svg viewBox="0 0 24 24" className="h-7 w-7" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d={dir === 1 ? "M9 5l7 7-7 7" : "M15 5l-7 7 7 7"} />
      </svg>
    </button>
  );
}

// Horizontale rij kaarten met "See all" en pijlen op desktop.
export default function TitleRow({ title, items, href, hint, ranked, progress, onRemove }: {
  title: string;
  items: Title[];
  href?: string;
  hint?: ReactNode;
  ranked?: boolean;
  progress?: Record<string, number>; // per t.key: 0-1 gekeken
  onRemove?: (t: Title) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ l: false, r: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    el.addEventListener("scroll", measure, { passive: true });
    return () => {
      ro.disconnect();
      el.removeEventListener("scroll", measure);
    };
  }, [items.length]);

  if (!items.length) return null;
  const scroll = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.85, behavior: "smooth" });

  return (
    <section className="group/row mt-6 md:mt-8">
      <div className={`mb-1 flex flex-wrap items-baseline gap-x-3 ${GUTTER}`}>
        <h2 className="text-lg font-bold md:text-xl">
          {href ? <Link href={href} className="hover:text-[#C6FF3D]">{title}</Link> : title}
        </h2>
        {href && (
          <Link href={href} className="text-sm font-semibold text-[#C6FF3D]/80 hover:text-[#C6FF3D]">
            See all ›
          </Link>
        )}
        {hint && <p className="text-sm text-neutral-400">{hint}</p>}
      </div>
      <div className="relative">
        <div
          ref={ref}
          className={`flex snap-x snap-mandatory gap-2 overflow-x-auto py-2 md:gap-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${GUTTER} ${SNAP}`}
        >
          {items.map((t, i) =>
            ranked ? (
              // Top 10: groot genummerd cijfer naast de kaart (zoals Netflix).
              <div key={t.key} className="flex shrink-0 snap-start items-start">
                <span aria-hidden="true" className="mr-1 mt-4 select-none text-7xl font-black leading-none text-neutral-950 [-webkit-text-stroke:2px_#C6FF3D] md:mt-6 md:text-8xl">{i + 1}</span>
                <TitleCard t={t} />
              </div>
            ) : (
              <TitleCard key={t.key} t={t} progress={progress?.[t.key]} onRemove={onRemove ? () => onRemove(t) : undefined} />
            ),
          )}
        </div>
        {edge.l && <Arrow dir={-1} onClick={() => scroll(-1)} />}
        {edge.r && <Arrow dir={1} onClick={() => scroll(1)} />}
      </div>
    </section>
  );
}

// Grijze plekken terwijl de catalogus laadt (geen verspringende pagina).
export function RowSkeleton({ rows = 2 }: { rows?: number }) {
  return (
    <>
      {Array.from({ length: rows }, (_, i) => (
        <section key={i} className="mt-6 md:mt-8" aria-hidden="true">
          <div className={GUTTER}>
            <div className="mb-3 h-5 w-40 animate-pulse rounded bg-neutral-800" />
          </div>
          <div className={`flex gap-2 overflow-hidden py-2 md:gap-3 ${GUTTER}`}>
            {Array.from({ length: 6 }, (_, j) => (
              <div key={j} className={`${ROW_CARD} shrink-0`}>
                <div className="aspect-video animate-pulse rounded-md bg-neutral-800/80" />
                <div className="mt-2 h-3.5 w-2/3 animate-pulse rounded bg-neutral-800/80" />
              </div>
            ))}
          </div>
        </section>
      ))}
    </>
  );
}
