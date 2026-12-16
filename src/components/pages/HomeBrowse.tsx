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
import { inProgress, useMounted } from "@/lib/progress";

// Homepage: billboard (Film of the Day), dan rijen: series, films, stemmen, gevolgd, populair, nieuw en per genre.
export default function HomeBrowse() {
  const cat = useCatalog();
  const { following } = useStore();
  const [fotd, setFotd] = useState<Title | null | undefined>(undefined);
  const mounted = useMounted();
  const resumeIds = useMemo(() => (mounted ? inProgress().map((p) => p.id) : []), [mounted]);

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
  const eyebrow = fotd ? `🏆 ${MAIN_LABEL}` : hero?.kind === "series" ? "Featured series" : "Featured";

  return (
    <main className="pb-20">
      <Billboard t={hero} eyebrow={eyebrow} />
      <div className="relative z-10 md:-mt-[5vw]">
        <PostBanner />
        {!cat ? (
          <RowSkeleton rows={3} />
        ) : (
          <>
            <TitleRow title="Continue watching" items={resumeIds.map((id) => cat.byVideo[id]).filter((t): t is Title => Boolean(t) && !t.demo)} />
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
