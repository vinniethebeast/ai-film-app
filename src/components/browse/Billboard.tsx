"use client";

import Link from "next/link";
import { useCalm } from "@/lib/useCalm";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { plural, type Title } from "@/lib/catalog";
import { clock } from "@/lib/episodes";
import { actions, useStore } from "@/lib/store";

// Hoogte van de vaste kopbalk: de billboard schuift eronder (de balk is daar doorzichtig).
const PULL = "-mt-[100px] md:-mt-16";
const SIZE = "h-[122vw] max-h-[80dvh] min-h-[440px] sm:h-[70vw] md:h-[56vw] md:max-h-[86vh] md:min-h-[500px]";

const KIND: Record<Title["kind"], string> = { series: "Series", film: "Film", episode: "Episode", teaser: "Teaser" };

function Icon({ d, className = "h-5 w-5" }: { d: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const PLAY = "M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5Z";
const INFO = "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4.6a1.4 1.4 0 1 1 0 2.8 1.4 1.4 0 0 1 0-2.8ZM13.5 17h-3v-1.2h.8v-4.6h-.8V10h2.2v5.8h.8Z";

// Grote uitgelichte titel bovenaan: stil voorproefje op de achtergrond, titel, info en knoppen.
export default function Billboard({
  t,
  eyebrow,
  heading = "h1",
  secondary,
  extra,
  play,
}: {
  t: Title | null;
  play?: { href: string; label: string }; // bv. "Continue E3" op de seriepagina
  eyebrow?: string;
  heading?: "h1" | "h2";
  secondary?: ReactNode; // vervangt de tweede knop (bv. delen op de seriepagina)
  extra?: ReactNode; // onder "by ..." (bv. socials, prijzen)
}) {
  const H = heading;
  const video = useRef<HTMLVideoElement>(null);
  const [soundOn, setSoundOn] = useState<string | null>(null); // voorproefje waarvan het geluid aan staat
  const { saved } = useStore();
  const calm = useCalm();
  const preview = calm ? undefined : t?.preview;

  // Verborgen door Next.js (andere pagina open): stil en op pauze. Terug: weer (stil) afspelen.
  useLayoutEffect(() => {
    const v = video.current;
    v?.play().catch(() => {});
    return () => {
      if (!v) return;
      v.pause();
      v.muted = true;
      setSoundOn(null);
    };
  }, [preview]);

  if (!t)
    return (
      <section className={`relative ${PULL}`} aria-hidden="true">
        <div className={`${SIZE} w-full animate-pulse bg-gradient-to-b from-neutral-900 to-neutral-950`} />
      </section>
    );

  const isSaved = Boolean(t.saveId && saved.includes(t.saveId));
  const soon = t.kind === "teaser" || (t.kind === "series" && !t.episodes);
  const facts = [
    t.kind === "series" ? (t.episodes ? plural(t.episodes, "episode") : t.teasers ? "Teaser out now" : "") : t.label,
    t.genre,
    t.kind !== "series" && t.runtime ? clock(t.runtime) : "",
  ].filter(Boolean);
  const info = t.kind === "series" ? t.href : t.seriesId ? `/serie/${t.seriesId}` : null;
  const muted = soundOn !== t.preview;
  const toggleSound = () => {
    const v = video.current;
    if (!v || !t.preview) return;
    v.muted = !muted;
    if (muted) v.play().catch(() => {});
    setSoundOn(muted ? t.preview : null);
  };

  return (
    <section className={`relative ${PULL}`}>
      <div className={`relative ${SIZE} w-full overflow-hidden bg-neutral-900`}>
        {t.poster && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={t.poster} alt="" fetchPriority="high" className="absolute inset-0 h-full w-full object-cover" />
        )}
        {preview && (
          <video
            key={preview}
            ref={video}
            src={preview}
            poster={t.poster}
            autoPlay
            muted
            loop
            playsInline
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/85 via-neutral-950/25 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 h-3/4 bg-gradient-to-t from-neutral-950 via-neutral-950/60 to-transparent" />
        <div className="absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-black/60 to-transparent" />
      </div>

      <div className="absolute inset-x-0 bottom-0">
        <div className="mx-auto flex max-w-7xl items-end justify-between gap-4 px-4 pb-6 md:px-8 md:pb-[calc(5vw+2.5rem)]">
          <div className="min-w-0 max-w-2xl">
            {eyebrow && <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#C6FF3D] md:text-sm">{eyebrow}</p>}
            <H className="mt-2 text-4xl font-black leading-[0.95] tracking-tight drop-shadow md:text-6xl lg:text-7xl">{t.title}</H>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-neutral-200">
              <span className="rounded border border-white/40 px-1.5 text-xs font-semibold uppercase tracking-wider">{KIND[t.kind]}</span>
              {facts.map((f, i) => (
                <span key={i} className="after:ml-2 after:text-neutral-500 after:content-['·'] last:after:hidden">{f}</span>
              ))}
            </p>
            {(() => {
              // Geen beschrijving: korte standaardzin i.p.v. een leeg gat in de banner.
              const text = t.description?.trim() || (t.maker ? `${/^[aeiou]/i.test(t.genre) ? "An" : "A"} ${t.genre.toLowerCase()} ${t.kind === "series" ? "series" : "film"} by ${t.maker}. Watch free on Seedreel.` : "");
              return text ? <p className="mt-3 line-clamp-2 max-w-xl text-sm text-neutral-200 md:line-clamp-3 md:text-base">{text}</p> : null;
            })()}
            <p className="mt-2 text-sm text-neutral-400">
              by {t.makerHref ? <Link href={t.makerHref} className="font-semibold text-neutral-200 hover:underline">{t.maker}</Link> : t.maker}
            </p>
            {extra}
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link href={play?.href ?? t.playHref} className="flex items-center gap-2 rounded-md bg-white px-5 py-2.5 font-bold text-black hover:bg-white/85 md:px-7 md:text-lg">
                <Icon d={PLAY} className="h-5 w-5 md:h-6 md:w-6" /> {play?.label ?? (soon ? "Watch teaser" : "Watch")}
              </Link>
              {secondary !== undefined ? (
                secondary
              ) : info ? (
                <Link href={info} className="flex items-center gap-2 rounded-md bg-neutral-500/40 px-5 py-2.5 font-bold backdrop-blur hover:bg-neutral-500/60 md:px-7 md:text-lg">
                  <Icon d={INFO} className="h-5 w-5 md:h-6 md:w-6" /> {t.kind === "series" ? "More info" : "Series"}
                </Link>
              ) : t.saveId ? (
                <button
                  onClick={() => actions.toggleSave(t.saveId!)}
                  className="flex items-center gap-2 rounded-md bg-neutral-500/40 px-5 py-2.5 font-bold backdrop-blur hover:bg-neutral-500/60 md:px-7 md:text-lg"
                >
                  {isSaved ? "✓ In My list" : "+ My list"}
                </button>
              ) : null}
            </div>
          </div>
          {preview && (
            <button
              onClick={toggleSound}
              aria-label={muted ? "Sound on" : "Sound off"}
              className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/50 bg-black/30 text-white hover:border-white hover:bg-black/50 md:h-11 md:w-11"
            >
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5 6 9H3v6h3l5 4V5Z" fill="currentColor" />
                {muted ? <path d="m16 9 5 6m0-6-5 6" /> : <path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />}
              </svg>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
