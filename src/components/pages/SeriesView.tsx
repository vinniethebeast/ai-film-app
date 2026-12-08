"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ShareSheet from "@/components/ShareSheet";
import SocialLinks from "@/components/SocialLinks";
import AwardBadges from "@/components/AwardBadges";
import TrailerPlayer from "@/components/TrailerPlayer";
import { trailerClips } from "@/lib/vertical";
import { getSeries, videosOfSeries, type CommunityVideo } from "@/lib/community";
import { formatViews } from "@/lib/data";
import CharacterManager from "@/components/CharacterManager";
import { useUser } from "@/lib/supabase/useUser";

export default function SeriesView() {
  const { id } = useParams<{ id: string }>();
  const [serie, setSerie] = useState<Awaited<ReturnType<typeof getSeries>> | undefined>(undefined);
  const [eps, setEps] = useState<CommunityVideo[]>([]);
  const [season, setSeason] = useState<number | null>(null);
  const { user } = useUser();
  const [trailer, setTrailer] = useState(false);
  const [awardLabels, setAwardLabels] = useState<string[]>([]);

  useEffect(() => {
    getSeries(id).then(setSerie);
    videosOfSeries(id).then(setEps);
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(location.search).get("trailer")) setTrailer(true);
  }, [id]);

  const clips = useMemo(() => trailerClips(eps), [eps]);

  if (serie === undefined) return null;
  if (!serie) return <main className="p-10 text-center text-neutral-400">This series doesn’t exist.</main>;

  const seasons = Array.from(new Set(eps.map((e) => e.season ?? 1))).sort((a, b) => a - b);
  const active = season ?? seasons[0] ?? 1;
  const list = eps.filter((e) => (e.season ?? 1) === active);
  const first = eps[0];

  return (
    <main className="pb-16">
      {trailer && clips.length > 0 && <TrailerPlayer clips={clips} title={serie.title} onClose={() => setTrailer(false)} />}
      <section className="relative h-[45vh] min-h-[300px] overflow-hidden bg-neutral-900">
        {first?.video_url && (
          <video src={first.video_url} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover opacity-60" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-neutral-950/40 to-transparent" />
        <div className="relative mx-auto flex h-full max-w-6xl flex-col justify-end px-4 pb-8 md:px-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">Series</p>
          <h1 className="text-4xl font-black md:text-5xl">{serie.title}</h1>
          {serie.description && <p className="mt-2 max-w-xl text-neutral-200">{serie.description}</p>}
          <p className="mt-2 text-sm text-neutral-400">
            door{" "}
            {serie.profiles?.handle ? (
              <Link href={`/m/${serie.profiles.handle}`} className="underline">{serie.profiles.name || serie.profiles.handle}</Link>
            ) : (
              serie.profiles?.name ?? "maker"
            )}{" "}
            · {seasons.length} {seasons.length === 1 ? "season" : "seasons"} · {eps.length} episodes
          </p>
          <div className="mt-2"><SocialLinks socials={serie.profiles?.socials} small /></div>
          <div className="mt-2"><AwardBadges by="series_id" id={serie.id} onLoad={setAwardLabels} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {first && (
              <Link href={`/v/${first.id}`} className="rounded bg-white px-6 py-2 font-bold text-black">▶ Play from episode 1</Link>
            )}
            {clips.length > 0 && (
              <>
                <button onClick={() => setTrailer(true)} className="rounded bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700">🎬 Trailer</button>
                <ShareSheet path={`/serie/${serie.id}?trailer=1`} title={serie.title} handle={serie.profiles?.handle} target={`serie:${serie.id}`}
                  clips={clips} kicker="Trailer" fit="cover" label="Share trailer" studio={serie.profiles?.socials} maker={serie.profiles?.name} award={awardLabels[0]} />
              </>
            )}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 md:px-8">
        <div className="mt-6">
          <CharacterManager seriesId={serie.id} editable={user?.id === serie.user_id} />
        </div>
        {seasons.length > 1 && (
          <div className="mt-6 flex flex-wrap gap-2">
            {seasons.map((s) => (
              <button key={s} onClick={() => setSeason(s)}
                className={`rounded-full px-4 py-1.5 text-sm font-semibold ${s === active ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
                Season {s}
              </button>
            ))}
          </div>
        )}
        <h2 className="mt-6 text-xl font-bold">Season {active}</h2>
        {list.length === 0 ? (
          <p className="mt-3 text-neutral-400">No episodes yet.</p>
        ) : (
          <ol className="mt-3 space-y-3">
            {list.map((e) => (
              <li key={e.id}>
                <Link href={`/v/${e.id}`} className="flex items-center gap-4 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                  <span className="w-8 text-center text-2xl font-black text-neutral-500">{e.episode}</span>
                  {e.video_url && <video src={`${e.video_url}#t=1`} preload="metadata" muted className="aspect-video w-36 rounded object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.title}</p>
                    {e.description && <p className="line-clamp-2 text-sm text-neutral-400">{e.description}</p>}
                    <p className="text-xs text-neutral-500">{formatViews(e.views)}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        )}
      </div>
    </main>
  );
}
