"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { currentFilmOfTheDay, type Ranked } from "@/lib/featured";
import { makerName } from "@/lib/community";
import { formatScore, formatViews } from "@/lib/data";

export default function FilmOfTheDay() {
  const [f, setF] = useState<Ranked | null>(null);
  useEffect(() => {
    currentFilmOfTheDay().then(setF);
  }, []);
  if (!f) return null;
  const { v, s } = f;
  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 md:px-8">
      <Link href={`/v/${v.id}`} className="flex flex-col overflow-hidden rounded-xl border border-amber-400/30 bg-gradient-to-r from-amber-500/10 to-neutral-900 md:flex-row">
        {v.video_url && <video src={`${v.video_url}#t=1`} muted autoPlay loop playsInline className="aspect-video w-full object-cover md:w-96" />}
        <div className="flex flex-col justify-center p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">🏆 Film of the Day</p>
          <h2 className="mt-1 text-2xl font-black">{v.title}</h2>
          <p className="mt-1 text-sm text-neutral-300">by {makerName(v)} · {formatViews(v.views)}{s.stemmen ? ` · ★ ${formatScore(s.publiek)}` : ""}</p>
          {v.description && <p className="mt-2 line-clamp-2 text-sm text-neutral-400">{v.description}</p>}
          <span className="mt-3 w-fit rounded bg-white px-4 py-1.5 text-sm font-bold text-black">▶ Watch</span>
        </div>
      </Link>
    </section>
  );
}
