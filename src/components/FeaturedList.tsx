"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { MAIN_LABEL } from "@/lib/awards";
import { currentFilmOfTheDay, rankedFilms, type Ranked } from "@/lib/featured";
import { makerName, type CommunityVideo } from "@/lib/community";
import { formatScore } from "@/lib/data";
import ShareSheet from "@/components/ShareSheet";

// Voor de officiële Seedreel-accounts: Film of the Day + best beoordeelde films, klaar om te posten.
const clipsOf = (v: CommunityVideo) => {
  const sc = (v.scenes ?? []).filter((s) => s.status === "klaar" && s.url).map((s) => ({ url: s.url!, start: 0, dur: s.seconds || 8 }));
  return sc.length ? sc : v.video_url ? [{ url: v.video_url, start: 0, dur: 8 }] : [];
};

function Row({ r, fotd }: { r: Ranked; fotd?: boolean }) {
  const { v, s } = r;
  return (
    <li className={`flex flex-wrap items-center gap-4 rounded-lg p-3 ${fotd ? "border border-amber-400/40 bg-amber-500/10" : "bg-neutral-800"}`}>
      {v.video_url && <video playsInline src={`${v.video_url}#t=1`} preload="metadata" muted className="aspect-video w-32 rounded object-cover" />}
      <div className="min-w-0 flex-1">
        {fotd && <p className="text-xs font-bold uppercase tracking-widest text-amber-400">🏆 {MAIN_LABEL}</p>}
        <Link href={`/v/${v.id}`} className="font-semibold hover:underline">{v.title}</Link>
        <p className="text-sm text-neutral-400">
          {makerName(v)} · {v.views} views · {s.stemmen ? `★ ${formatScore(s.publiek)} (${s.stemmen})` : "no ratings"} · 👍 {s.likes}
        </p>
      </div>
      <ShareSheet path={`/v/${v.id}`} title={v.title} handle={v.profiles?.handle} target={`featured:${v.id}`} clips={clipsOf(v)}
        maker={makerName(v)} theme={v.theme} studio={v.profiles?.socials} featured award={fotd ? MAIN_LABEL : null} kicker={fotd ? MAIN_LABEL : "Featured on Seedreel"} label="Post" />
    </li>
  );
}

export default function FeaturedList() {
  const [top, setTop] = useState<Ranked[]>([]);
  const [day, setDay] = useState<Ranked | null>(null);
  useEffect(() => {
    rankedFilms().then((r) => setTop(r.slice(0, 10)));
    currentFilmOfTheDay().then(setDay);
  }, []);
  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">Featured: post on the official Seedreel accounts</h2>
      <p className="text-sm text-neutral-400">Each post gets a 9:16 video and a caption that credits the maker and links to their profile.</p>
      <ul className="mt-4 space-y-2">
        {day && <Row r={day} fotd />}
        {top.filter((r) => r.v.id !== day?.v.id).map((r) => <Row key={r.v.id} r={r} />)}
      </ul>
      {!top.length && <p className="mt-3 text-sm text-neutral-500">No films yet.</p>}
    </section>
  );
}
