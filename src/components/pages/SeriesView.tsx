"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import ShareSheet from "@/components/ShareSheet";
import SocialLinks from "@/components/SocialLinks";
import AwardBadges from "@/components/AwardBadges";
import TrailerPlayer from "@/components/TrailerPlayer";
import { trailerClips } from "@/lib/vertical";
import { challengeVideos, getSeries, makerName, videosOfSeries, type CommunityVideo } from "@/lib/community";
import { getSupabase } from "@/lib/supabase/client";
import { monthLabel, type Challenge } from "@/lib/challenge";
import { useNow } from "@/lib/useNow";
import { formatViews } from "@/lib/data";
import CharacterManager from "@/components/CharacterManager";
import TeaserVote from "@/components/TeaserVote";
import { useUser } from "@/lib/supabase/useUser";
import { canCreate } from "@/lib/creators";
import { statsForVideos } from "@/lib/stats";
import { useStore } from "@/lib/store";
import { clock, EPISODE_MIN_SECONDS, isFullEpisode, runtime } from "@/lib/episodes";

export default function SeriesView() {
  const { id } = useParams<{ id: string }>();
  const [serie, setSerie] = useState<Awaited<ReturnType<typeof getSeries>> | undefined>(undefined);
  const [eps, setEps] = useState<CommunityVideo[]>([]);
  const [season, setSeason] = useState<number | null>(null);
  const { user } = useUser();
  const [trailer, setTrailer] = useState(false);
  const [awardLabels, setAwardLabels] = useState<string[]>([]);
  const [challenges, setChallenges] = useState<Challenge[]>([]);
  const [alts, setAlts] = useState<CommunityVideo[]>([]);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const store = useStore();
  const now = useNow(60000);

  useEffect(() => {
    getSeries(id).then(setSerie);
    videosOfSeries(id).then(setEps);
    (async () => {
      const { data } = (await getSupabase()?.from("challenges").select("*").eq("series_id", id).order("month", { ascending: false })) ?? { data: null };
      const list = (data ?? []) as Challenge[];
      setChallenges(list);
      const entries = await challengeVideos(list.map((c) => c.id));
      const hide = new Set(list.flatMap((c) => [...(c.vetoed ?? []), ...(c.winner_video_id ? [c.winner_video_id] : [])]));
      // Alleen afgesloten challenges: tijdens de challenge staan de inzendingen op de challenge-pagina.
      const closed = new Set(list.filter((c) => c.closed_at || c.winner_video_id).map((c) => c.id));
      setAlts(entries.filter((v) => !hide.has(v.id) && closed.has(v.challenge_id ?? "")));
    })();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (new URLSearchParams(location.search).get("trailer")) setTrailer(true);
  }, [id]);

  const clips = useMemo(() => trailerClips(eps), [eps]);
  // Afleveringen = 5+ minuten. Korter = teaser voor die aflevering (kijkers stemmen of hij gemaakt wordt).
  const full = useMemo(() => eps.filter(isFullEpisode), [eps]);
  const teasers = useMemo(() => eps.filter((e) => !isFullEpisode(e)), [eps]);
  const teaserIds = teasers.map((t) => t.id).join();
  useEffect(() => {
    if (!teaserIds) return;
    statsForVideos(teaserIds.split(","), user?.id).then((st) => setVotes(Object.fromEntries(Object.entries(st).map(([k, x]) => [k, x.likes]))));
  }, [teaserIds, user?.id]);

  if (serie === undefined) return null;
  if (!serie) return <main className="p-10 text-center text-neutral-400">This series doesn’t exist.</main>;

  const seasons = Array.from(new Set(full.map((e) => e.season ?? 1))).sort((a, b) => a - b);
  const active = season ?? seasons[0] ?? 1;
  const list = full.filter((e) => (e.season ?? 1) === active);
  const first = full[0];
  const owner = user?.id === serie.user_id && canCreate(user?.id);
  const madeOf = (t: CommunityVideo) => full.find((e) => (e.season ?? 1) === (t.season ?? 1) && e.episode === t.episode) ?? null;
  const total = (t: CommunityVideo) => (votes[t.id] ?? 0) + (user && store.votes[t.id] === 1 ? 1 : 0);
  const openTeasers = teasers.filter((t) => !madeOf(t)).sort((a, b) => total(b) - total(a));
  const madeTeasers = teasers.filter((t) => madeOf(t));

  return (
    <main className="pb-16">
      {trailer && clips.length > 0 && <TrailerPlayer clips={clips} title={serie.title} onClose={() => setTrailer(false)} />}
      <section className="relative h-[45vh] min-h-[300px] overflow-hidden bg-neutral-900">
        {(first ?? eps[0])?.video_url && (
          <video src={(first ?? eps[0])!.video_url!} autoPlay muted loop playsInline className="absolute inset-0 h-full w-full object-cover opacity-60" />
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
            · {seasons.length > 1 ? `${seasons.length} seasons · ` : ""}{full.length} {full.length === 1 ? "episode" : "episodes"}
            {teasers.length > 0 && ` · ${teasers.length} ${teasers.length === 1 ? "teaser" : "teasers"}`}
          </p>
          <div className="mt-2"><SocialLinks socials={serie.profiles?.socials} small /></div>
          <div className="mt-2"><AwardBadges by="series_id" id={serie.id} onLoad={setAwardLabels} /></div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            {first ? (
              <Link href={`/v/${first.id}`} className="rounded bg-white px-6 py-2 font-bold text-black">▶ Play from episode {first.episode ?? 1}</Link>
            ) : openTeasers[0] && (
              <Link href={`/v/${openTeasers[0].id}`} className="rounded bg-white px-6 py-2 font-bold text-black">▶ Watch the teaser</Link>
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
        {now !== null && challenges.filter((c) => !c.closed_at && now < Date.parse(c.vote_until)).map((c) => (
          <Link key={c.id} href={`/challenge?id=${c.id}`}
            className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-600/10 p-4 hover:border-rose-400">
            <div>
              <p className="text-xs font-bold uppercase tracking-widest text-rose-400">🎬 Episode Challenge · {monthLabel(c.month)}</p>
              <p className="font-bold">
                {now < Date.parse(c.submit_until) ? `Make episode ${c.episode} of this series. The best one becomes the official episode.` : `Vote for the best version of episode ${c.episode}.`}
              </p>
            </div>
            <span className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black">{now < Date.parse(c.submit_until) ? "Take part" : "Vote"}</span>
          </Link>
        ))}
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
        {openTeasers.length > 0 && (
          <section className="mt-8">
            <h2 className="text-xl font-bold">Upcoming episodes</h2>
            <p className="text-sm text-neutral-400">Watch the teasers and vote which episode gets made next.</p>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {openTeasers.map((t) => (
                <li key={t.id} className="rounded-lg bg-neutral-900 p-3">
                  <Link href={`/v/${t.id}`} className="flex items-center gap-3 hover:opacity-90">
                    {t.video_url && <video src={`${t.video_url}#t=1`} preload="metadata" muted className="aspect-video w-32 rounded object-cover" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold uppercase tracking-widest text-rose-400">Teaser · Episode {t.episode ?? "?"}</p>
                      <p className="truncate font-semibold">{t.title}</p>
                      <p className="text-xs text-neutral-500">{clock(runtime(t))} · {formatViews(t.views)}</p>
                    </div>
                  </Link>
                  <div className="mt-3"><TeaserVote video={t} base={votes[t.id] ?? 0} owner={owner} compact /></div>
                </li>
              ))}
            </ul>
          </section>
        )}
        <h2 className="mt-8 text-xl font-bold">{seasons.length > 1 ? `Season ${active}` : "Episodes"}</h2>
        {list.length === 0 ? (
          <p className="mt-3 text-neutral-400">
            No full episodes yet. An episode needs at least {clock(EPISODE_MIN_SECONDS)}{teasers.length ? "; shorter videos are teasers above." : "."}
          </p>
        ) : (
          <ol className="mt-3 space-y-3">
            {list.map((e) => (
              <li key={e.id}>
                <Link href={`/v/${e.id}`} className="flex items-center gap-4 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                  <span className="w-8 text-center text-2xl font-black text-neutral-500">{e.episode}</span>
                  {e.video_url && <video src={`${e.video_url}#t=1`} preload="metadata" muted className="aspect-video w-36 rounded object-cover" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{e.title}</p>
                    {e.challenge_id && <p className="text-xs text-amber-300">🏆 Episode Challenge winner · by {makerName(e)}</p>}
                    {e.description && <p className="line-clamp-2 text-sm text-neutral-400">{e.description}</p>}
                    <p className="text-xs text-neutral-500">{clock(runtime(e))} · {formatViews(e.views)}</p>
                  </div>
                </Link>
                {(owner && e.user_id === user?.id) && (
                  <Link href={`/studio/${e.id}`} className="mt-1 inline-block text-xs text-neutral-400 underline hover:text-white">✎ Edit episode</Link>
                )}
              </li>
            ))}
          </ol>
        )}

        {madeTeasers.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-bold">Teasers</h2>
            <ul className="mt-3 flex flex-wrap gap-3">
              {madeTeasers.map((t) => (
                <li key={t.id}>
                  <Link href={`/v/${t.id}`} className="block w-48 rounded-lg bg-neutral-900 p-2 hover:bg-neutral-800">
                    {t.video_url && <video src={`${t.video_url}#t=1`} preload="metadata" muted className="aspect-video w-full rounded object-cover" />}
                    <p className="mt-1 truncate text-sm font-semibold">{t.title}</p>
                    <p className="text-xs text-neutral-500">Teaser · Episode {t.episode}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {alts.length > 0 && (
          <section className="mt-10">
            <h2 className="text-xl font-bold">Alternative episodes</h2>
            <p className="text-sm text-neutral-400">Other makers’ versions from the Episode Challenge.</p>
            <ul className="mt-3 grid gap-3 md:grid-cols-2">
              {alts.map((e) => {
                const ch = challenges.find((c) => c.id === e.challenge_id);
                return (
                  <li key={e.id}>
                    <Link href={`/v/${e.id}`} className="flex items-center gap-3 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                      {e.video_url && <video src={`${e.video_url}#t=1`} preload="metadata" muted className="aspect-video w-28 rounded object-cover" />}
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-semibold">{e.title}</p>
                        <p className="text-xs text-neutral-400">by {makerName(e)}{ch ? ` · alt. episode ${ch.episode} · ${monthLabel(ch.month)}` : ""}</p>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
