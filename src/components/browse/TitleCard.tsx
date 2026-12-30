"use client";

import Link from "next/link";
import { useCalm } from "@/lib/useCalm";
import { useEffect, useRef, useState } from "react";
import { AWARD_LABEL, type AwardKind } from "@/lib/awards";
import { winnerMap } from "@/lib/awards-client";
import { plural, type Title } from "@/lib/catalog";
import { clock } from "@/lib/episodes";
import { formatScore, formatViews } from "@/lib/data";
import { actions, useStore } from "@/lib/store";

export const ROW_CARD = "w-[44vw] sm:w-56 md:w-60 lg:w-64 xl:w-72";

export function subline(t: Title) {
  if (t.kind === "series") return `${t.episodes ? plural(t.episodes, "episode") : "Coming soon"} · ${t.maker}`;
  if (t.kind === "teaser" || t.kind === "episode") return [t.seriesTitle, t.label].filter(Boolean).join(" · ") || t.maker;
  return `${t.maker} · ${formatViews(t.views)}`;
}

function Badge({ t }: { t: Title }) {
  const base = "absolute left-1.5 top-1.5 rounded px-1.5 py-px text-[10px] font-black tracking-wider md:text-[11px]";
  if (t.kind === "series") return <span className={`${base} bg-[#C6FF3D] text-black`}>SERIES</span>;
  if (t.kind === "teaser") return <span className={`${base} border border-[#C6FF3D]/70 bg-black/75 text-[#C6FF3D]`}>TEASER · VOTE</span>;
  if (t.fresh) return <span className={`${base} bg-rose-600 text-white`}>NEW</span>;
  if (t.rating) return <span className={`${base} bg-black/75 text-amber-300`}>★ {formatScore(t.rating)}</span>;
  return null;
}

// Kaart in een rij of raster. Desktop: na even hoveren speelt een stil voorproefje.
export default function TitleCard({ t, grid = false, progress, onRemove, removeLabel = "Remove from Continue watching" }: { t: Title; grid?: boolean; progress?: number; onRemove?: () => void; removeLabel?: string }) {
  const [hover, setHover] = useState(false);
  const calm = useCalm();
  const { saved } = useStore();
  const isSaved = Boolean(t.saveId && saved.includes(t.saveId));
  const [flash, setFlash] = useState<string | null>(null);
  useEffect(() => {
    if (!flash) return;
    const x = setTimeout(() => setFlash(null), 1400);
    return () => clearTimeout(x);
  }, [flash]);
  const [won, setWon] = useState<AwardKind | null>(null);
  useEffect(() => {
    if (t.demo) return;
    let alive = true;
    winnerMap().then((m) => alive && setWon(m.get(t.id) ?? null));
    return () => { alive = false; };
  }, [t.id, t.demo]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const enter = () => {
    clearTimeout(timer.current);
    if (!window.matchMedia("(hover: hover)").matches) return; // niet op telefoons
    timer.current = setTimeout(() => setHover(true), 350);
  };
  const leave = () => {
    clearTimeout(timer.current);
    setHover(false);
  };
  const corner = t.kind === "series" ? (t.episodes ? `${t.episodes} ep` : t.teasers ? "Teaser" : "") : t.runtime ? clock(t.runtime) : "";

  return (
    <Link
      href={t.href}
      onMouseEnter={enter}
      onMouseLeave={leave}
      className={`group/card block shrink-0 snap-start outline-none ${grid ? "w-full" : ROW_CARD}`}
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-neutral-800 ring-[#C6FF3D] transition duration-200 group-hover/card:scale-[1.04] group-hover/card:ring-2 group-focus-visible/card:ring-2">
        {t.poster ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.poster} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
        ) : t.preview ? (
          <video src={`${t.preview}#t=1`} muted playsInline preload="metadata" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center text-xs text-neutral-500">No preview</div>
        )}
        {hover && !calm && t.preview && (
          <video
            src={t.preview}
            autoPlay
            muted
            loop
            playsInline
            onPlaying={(e) => (e.currentTarget.style.opacity = "1")}
            style={{ opacity: 0 }}
            className="absolute inset-0 h-full w-full object-cover transition-opacity duration-300"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/60 to-transparent" />
        <Badge t={t} />
        {won && <span title={AWARD_LABEL[won].label} className="absolute right-1.5 top-1.5 rounded bg-[#F5C542] px-1.5 py-px text-[10px] font-black text-black md:text-[11px]">🏆 {won === "series_month" ? "SERIES OF THE MONTH" : AWARD_LABEL[won].label.toUpperCase()}</span>}
        {onRemove && (
          <button
            type="button"
            aria-label={removeLabel}
            title={removeLabel}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); onRemove(); }}
            className="absolute left-1.5 top-1.5 z-10 flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-sm text-white opacity-100 hover:bg-black md:opacity-0 md:group-hover/card:opacity-100 md:focus-visible:opacity-100"
          >✕</button>
        )}
        {t.saveId && !onRemove && (
          <button
            type="button"
            aria-label={isSaved ? "Remove from My list" : "Add to My list"}
            aria-pressed={isSaved}
            title={isSaved ? "In My list" : "Add to My list"}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setFlash(isSaved ? "Removed from My list" : "Added to My list"); actions.toggleSave(t.saveId!); }}
            className={`absolute bottom-2 right-2 z-10 hidden h-7 w-7 items-center justify-center rounded-full border text-sm font-bold md:flex md:opacity-0 md:group-hover/card:opacity-100 md:focus-visible:opacity-100 ${isSaved ? "border-white bg-white text-black" : "border-white/70 bg-black/60 text-white hover:border-white"}`}
          >{isSaved ? "✓" : "+"}</button>
        )}
        <span role="status" className={`pointer-events-none absolute inset-x-2 top-1/2 -translate-y-1/2 rounded bg-black/80 py-1 text-center text-xs font-bold transition-opacity ${flash ? "opacity-100" : "opacity-0"}`}>{flash}</span>
        {progress !== undefined && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-white/25">
            <div className="h-full bg-[#C6FF3D]" style={{ width: `${Math.round(Math.min(1, Math.max(0.03, progress)) * 100)}%` }} />
          </div>
        )}
        {corner && <span className="absolute bottom-1.5 right-1.5 rounded bg-black/70 px-1.5 text-[11px] font-semibold tabular-nums">{corner}</span>}
      </div>
      <div className="mt-1.5 px-0.5">
        <h3 className="truncate text-sm font-semibold md:text-[15px]">{t.title}</h3>
        <p className="truncate text-xs text-neutral-400">{subline(t)}</p>
      </div>
    </Link>
  );
}
