"use client";

import { useEffect, useMemo, useState } from "react";
import Billboard from "@/components/browse/Billboard";
import TitleRow, { RowSkeleton } from "@/components/browse/TitleRow";
import ChallengeBanner from "@/components/ChallengeBanner";
import PostBanner from "@/components/PostBanner";
import { byNewest, titleOfVideo, useCatalog, type Title } from "@/lib/catalog";
import { currentFilmOfTheDay } from "@/lib/featured";
import { MAIN_LABEL } from "@/lib/awards";
import { GREENLIGHT_VOTES } from "@/lib/episodes";
import { genreSlug } from "@/lib/genres";
import { useStore } from "@/lib/store";
import { forgetProgress, inProgress, useMounted } from "@/lib/progress";

// Homepage: billboard (Film of the Day), dan rijen: series, films, stemmen, gevolgd, populair, nieuw en per genre.
export default function HomeBrowse() {
  const cat = useCatalog();
  const { following } = useStore();
  const [fotd, setFotd] = useState<Title | null | undefined>(undefined);
  const mounted = useMounted();
  const [forgot, setForgot] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const resume = useMemo(() => (mounted ? inProgress() : []), [mounted, forgot]);

  useEffect(() => {
    let alive = true;
    // Max 6 s wachten op de prijswinnaar; anders de best scorende titel tonen (geen lege billboard).
    Promise.race([currentFilmOfTheDay(), new Promise<null>((r) => setTimeout(() => r(null), 6000))])
      .then((f) => alive && setFotd(f ? titleOfVideo(f.v) : null))
      .catch(() => alive && setFotd(null));
    return () => {
      alive = false;
    };
  }, []);

  const hero = !cat || fotd === undefined ? null : (fotd && (cat.byVideo[fotd.id] ?? fotd)) || cat.series[0] || cat.films[0] || null;
  // Serie in de billboard waar je al aan begon: "Continue S1 · E3" in plaats van opnieuw bij E1.
  const heroResume = hero?.kind === "series" && cat ? resume.map((p) => cat.byVideo[p.id]).find((t) => t?.seriesId === hero.id) : undefined;
  const heroPlay = heroResume ? { href: heroResume.playHref, label: heroResume.label ? `Continue ${heroResume.label.replace(/ · /, ":")}` : "Continue" } : undefined;
  const eyebrow = fotd ? `🏆 ${MAIN_LABEL}` : hero?.kind === "series" ? "Featured series" : "Featured";

  return (
    <main className="pb-20">
      <Billboard t={hero} eyebrow={eyebrow} play={heroPlay} />
      <div className="relative z-10 md:-mt-[5vw]">
        <PostBanner />
        {!cat ? (
          <RowSkeleton rows={3} />
        ) : (
          <>
            {(() => {
              const list = resume.map((p) => ({ p, t: cat.byVideo[p.id] })).filter((x): x is { p: (typeof resume)[number]; t: Title } => Boolean(x.t) && !x.t.demo);
              return (
                <TitleRow
                  title="Continue watching"
                  items={list.map((x) => x.t)}
                  progress={Object.fromEntries(list.map((x) => [x.t.key, x.p.t / Math.max(1, x.p.total)]))}
                  onRemove={(t) => {
                    const hit = list.find((x) => x.t.key === t.key);
                    if (hit) forgetProgress(hit.p.id);
                    setForgot((n) => n + 1);
                  }}
                />
              );
            })()}
            <TitleRow title="Series" items={cat.series} href="/series" />
            <TitleRow title="Films" items={cat.films} href="/films" />
            <ChallengeBanner />
            <TitleRow
              title="Vote: which episode gets made?"
              items={cat.teasers}
              hint={`Watch the teaser. At ${GREENLIGHT_VOTES} votes it gets the green light.`}
            />
            <TitleRow title="From creators you follow" items={cat.all.filter((t) => t.makerHandle && following.includes(t.makerHandle))} />
            {(() => {
              const top = cat.all.filter((t) => !t.demo).sort((a, b) => b.views - a.views).slice(0, 10);
              return top.length >= 3 ? <TitleRow title="Top 10 on Seedreel" items={top} ranked /> : null;
            })()}
            {(() => {
              // "Because you watched …": meer uit hetzelfde genre als je laatst bekeken titel.
              const last = resume.map((p) => cat.byVideo[p.id]).find((t) => t && !t.demo);
              if (!last) return null;
              const more = cat.all.filter((t) => t.genre === last.genre && t.key !== last.key && t.id !== last.seriesId && !(last.seriesId && t.seriesId === last.seriesId));
              const name = last.seriesTitle ?? last.title;
              return more.length >= 3 ? <TitleRow title={`Because you watched ${name}`} items={more.slice(0, 20)} /> : null;
            })()}
            <TitleRow title="Popular on Seedreel" items={cat.all.slice(0, 20)} />
            <TitleRow title="New on Seedreel" items={[...cat.all].sort(byNewest).slice(0, 20)} />
            {cat.genres.map(({ genre }) => (
              <TitleRow key={genre} title={genre} items={cat.all.filter((t) => t.genre === genre)} href={`/genre/${genreSlug(genre)}`} />
            ))}
          </>
        )}
      </div>
    </main>
  );
}
