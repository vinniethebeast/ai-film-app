"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { byNewest, byPopular, useCatalog, type Title } from "@/lib/catalog";
import { currentFilmOfTheDay, type Ranked } from "@/lib/featured";
import { MAIN_LABEL } from "@/lib/awards";
import { titleOfVideo } from "@/lib/catalog";
import { track } from "@/lib/track";

// Officiële Seedreel-accounts (link-in-bio).
export const OFFICIAL = [
  { id: "tiktok", label: "TikTok", url: "https://www.tiktok.com/@seedreel.ai" },
  { id: "instagram", label: "Instagram", url: "https://www.instagram.com/seedreel.ai" },
  { id: "youtube", label: "YouTube", url: "https://www.youtube.com/@seedreel.ai" },
];

type Posted = { id: string; title: string; part: number; t: number; still: string | null };

function Card({ t, badge }: { t: Title; badge?: string }) {
  return (
    <Link href={t.href} onClick={() => track("bio_click", { target: t.key })}
      className="flex items-center gap-3 rounded-xl bg-neutral-900 p-2 pr-4 hover:bg-neutral-800">
      <div className="relative aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
        {t.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.poster} alt="" className="h-full w-full object-cover" />
        ) : t.preview ? (
          <video src={`${t.preview}#t=1`} preload="metadata" muted playsInline className="h-full w-full object-cover" />
        ) : null}
      </div>
      <div className="min-w-0 flex-1">
        {badge && <p className="text-[10px] font-bold uppercase tracking-widest text-[#C6FF3D]">{badge}</p>}
        <p className="truncate font-semibold">{t.title}</p>
        <p className="truncate text-xs text-neutral-400">
          {t.kind === "series" && t.episodes ? `${t.episodes} episode${t.episodes === 1 ? "" : "s"} · ` : t.label ? `${t.label} · ` : ""}
          {t.maker}
        </p>
      </div>
      <span className="text-xl text-neutral-500">›</span>
    </Link>
  );
}

export default function LinksView() {
  const cat = useCatalog();
  const [fotd, setFotd] = useState<Ranked | null>(null);
  const [clips, setClips] = useState<Posted[]>([]);
  useEffect(() => {
    currentFilmOfTheDay().then(setFotd).catch(() => {});
    fetch("/api/clips").then((r) => r.json()).then((d) => setClips(d.clips ?? [])).catch(() => {});
  }, []);

  const real = (cat?.all ?? []).filter((t) => !t.demo);
  const series = real.filter((t) => t.kind === "series").sort(byNewest).slice(0, 4);
  const fotdTitle = fotd ? titleOfVideo(fotd.v) : null;
  const popular = real.filter((t) => t.kind !== "series" && t.id !== fotdTitle?.id).sort(byPopular).slice(0, 4);

  return (
    <main className="mx-auto max-w-md px-4 pb-16 pt-8">
      <div className="text-center">
        <h1 className="text-2xl font-black">AI series you can’t stop watching</h1>
        <p className="mt-1 text-sm text-neutral-400">Watch free. Vote on what happens next.</p>
      </div>

      {clips.length > 0 && (
        <div className="mt-6 space-y-2">
          <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">Just saw a clip? Keep watching</p>
          {clips.map((c) => (
            <Link key={c.id} href={c.t > 0 ? `/v/${c.id}?t=${c.t}&ref=clip` : `/v/${c.id}?ref=clip`} onClick={() => track("bio_click", { target: `clip:${c.id}` })}
              className="flex items-center gap-3 rounded-xl border border-[#C6FF3D]/40 bg-[#C6FF3D]/10 p-2 pr-4 hover:bg-[#C6FF3D]/20">
              <div className="aspect-video w-28 shrink-0 overflow-hidden rounded-lg bg-neutral-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {c.still && <img src={c.still} alt="" className="h-full w-full object-cover" />}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[10px] font-bold uppercase tracking-widest text-[#C6FF3D]">{c.t > 0 ? `▶ Part ${c.part + 1}` : "▶ Watch it all"}</p>
                <p className="truncate font-semibold">{c.title}</p>
              </div>
              <span className="text-xl text-[#C6FF3D]">›</span>
            </Link>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-2">
        {fotdTitle && <Card t={fotdTitle} badge={MAIN_LABEL} />}
        {series.map((t) => <Card key={t.key} t={t} badge="Series" />)}
        {popular.map((t) => <Card key={t.key} t={t} />)}
        {!cat && <p className="py-6 text-center text-sm text-neutral-500">Loading…</p>}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2 text-center text-sm font-semibold">
        <Link href="/series" className="rounded-xl bg-[#C6FF3D] py-3 text-black">All series</Link>
        <Link href="/challenge" className="rounded-xl bg-neutral-800 py-3 hover:bg-neutral-700">Episode Challenge</Link>
        <Link href="/upload" className="col-span-2 rounded-xl bg-[#F5C542] py-3 text-black">
          🏆 Post your AI video · win {MAIN_LABEL}
        </Link>
        <Link href="/creators" className="col-span-2 rounded-xl border border-[#C6FF3D]/60 py-3 text-[#C6FF3D] hover:bg-[#C6FF3D] hover:text-black">
          Make your own AI series
        </Link>
      </div>

      <div className="mt-8 flex justify-center gap-2">
        {OFFICIAL.map((s) => (
          <a key={s.id} href={s.url} target="_blank" rel="noopener noreferrer" className="rounded-full bg-neutral-900 px-3 py-1 text-xs text-neutral-300 hover:bg-neutral-800">
            {s.label}
          </a>
        ))}
      </div>
    </main>
  );
}
