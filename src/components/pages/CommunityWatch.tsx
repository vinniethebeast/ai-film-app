"use client";

import { avatarColor } from "@/lib/avatar";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import ConfirmButton from "@/components/ConfirmButton";
import { isAdminId, modAction } from "@/lib/mod-client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import InteractionBar, { FollowButton } from "@/components/InteractionBar";
import ReviewPanel from "@/components/ReviewPanel";
import { statsForVideos } from "@/lib/stats";
import { useUser } from "@/lib/supabase/useUser";
import { getSupabase } from "@/lib/supabase/client";
import { getCommunityVideo, getSeries, videosOfSeries, makerName, epLabel, toPlayItem, type CommunityVideo } from "@/lib/community";
import EpisodePlayer from "@/components/EpisodePlayer";
import TitleCard from "@/components/browse/TitleCard";
import { useCatalog, type Title } from "@/lib/catalog";
import TeaserVote from "@/components/TeaserVote";
import ShareSheet from "@/components/ShareSheet";
import NotifyButton from "@/components/NotifyButton";
import ReportButton from "@/components/ReportButton";
import AwardBadges from "@/components/AwardBadges";
import { monthLabel, phaseOf } from "@/lib/challenge";
import { useNow } from "@/lib/useNow";
import { formatViews } from "@/lib/data";
import { MAIN_LABEL } from "@/lib/awards";
import { clock, countsAsEpisode, runtime } from "@/lib/episodes";
import { trailerClips } from "@/lib/vertical";
import { canCreate } from "@/lib/creators";
import { track } from "@/lib/track";
import { progressOf, useMounted } from "@/lib/progress";

type Serie = { id: string; title: string; user_id: string; eps: CommunityVideo[] };

export default function CommunityWatch() {
  const { id: routeId } = useParams<{ id: string }>();
  // ?t=90: verder kijken waar een social clip stopte.
  const q = useSearchParams();
  const mounted = useMounted();
  const [restart, setRestart] = useState(0);
  // Eerder gestopt? Verder op die plek (vastgezet bij openen, niet meebewegen tijdens kijken).
  const hasT = Boolean(q.get("t"));
  const saved = useMemo(() => (mounted && !hasT ? progressOf(routeId)?.t ?? 0 : 0), [mounted, hasT, routeId]);
  const resume = restart ? 0 : saved;
  const startAt = Math.max(0, Number(q.get("t")) || 0) || resume;
  const fromClip = startAt > 0 && Boolean(q.get("ref"));
  // De speler gaat zelf door naar de volgende aflevering: dan wisselt alleen de inhoud, niet de pagina (fullscreen blijft).
  const [playing, setPlaying] = useState<string | null>(null);
  const id = playing ?? routeId;
  const [v, setV] = useState<CommunityVideo | null | undefined>(undefined);
  const counted = useRef(new Set<string>());
  const timeRef = useRef(0);
  const { user } = useUser();
  const [likes, setLikes] = useState(0);
  const [awardLabels, setAwardLabels] = useState<string[]>([]);
  const [ch, setCh] = useState<{ id: string; month: string; episode: number; starts_at: string; submit_until: string; vote_until: string; closed_at: string | null; winner_video_id: string | null; series: { title: string } | null } | null>(null);
  const now = useNow(60000);
  const router = useRouter();
  const cat = useCatalog();
  const challengeId = v?.challenge_id ?? null;
  useEffect(() => {
    if (!challengeId) return;
    getSupabase()?.from("challenges").select("id,month,episode,starts_at,submit_until,vote_until,closed_at,winner_video_id,series(title)")
      .eq("id", challengeId).maybeSingle()
      .then(({ data }) => setCh(data as unknown as typeof ch));
  }, [challengeId]);
  const [serie, setSerie] = useState<Serie | null>(null);

  useEffect(() => {
    statsForVideos([id], user?.id).then((s) => setLikes(s[id].likes));
  }, [id, user?.id]);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    const load = async () => {
      const data = await getCommunityVideo(id);
      setV(data);
      if (data?.status === "bezig" && !timer) {
        timer = setInterval(async () => {
          const r = await fetch(`/api/generate/${id}`).then((r) => r.json()).catch(() => null);
          if (r?.status && r.status !== "bezig") {
            clearInterval(timer);
            setV(await getCommunityVideo(id));
          }
        }, 6000);
      }
      if (data?.series_id) {
        const [se, eps] = await Promise.all([getSeries(data.series_id), videosOfSeries(data.series_id)]);
        if (se) setSerie({ id: se.id, title: se.title, user_id: se.user_id, eps });
      } else setSerie(null);
      if (data?.status === "klaar" && !counted.current.has(data.id)) {
        counted.current.add(data.id);
        getSupabase()?.rpc("add_view", { vid: data.id });
        track("watch", { target: data.id });
      }
    };
    load();
    return () => clearInterval(timer);
  }, [id]);

  // Afspeellijst: bij een volle aflevering alle volle afleveringen van de serie (binge), anders alleen deze film.
  const items = useMemo(() => {
    if (!v || v.status !== "klaar") return [];
    const full = serie && serie.id === v.series_id ? serie.eps.filter(countsAsEpisode) : [];
    return (full.some((e) => e.id === v.id) ? full : [v]).map(toPlayItem).filter((i) => i.scenes.length);
  }, [v, serie]);
  const playerId = items.some((i) => i.id === id) ? id : items[0]?.id;

  // Speler ging zelf door naar de volgende aflevering: tabtitel meenemen.
  const vTitle = v?.title;
  useEffect(() => {
    if (playing && vTitle) document.title = `${vTitle} – Seedreel`;
  }, [playing, vTitle]);

  function go(next: string) {
    setPlaying(next);
    window.history.replaceState(null, "", `/v/${next}`);
  }

  if (v === undefined) return null;
  if (v === null) return <main className="p-10 text-center text-neutral-400">This film doesn’t exist (anymore).</main>;
  const watchNext = cat ? suggestions(cat.all, v)[0] ?? null : null;

  const full = countsAsEpisode(v);
  const teaser = Boolean(v.series_id) && !full;
  const eps = serie && serie.id === v.series_id ? serie.eps : [];
  const fullEps = eps.filter(countsAsEpisode);
  const next = full ? fullEps[fullEps.findIndex((e) => e.id === v.id) + 1] : undefined;
  const made = teaser ? fullEps.find((e) => e.season === v.season && e.episode === v.episode) ?? null : null;
  const owner = user?.id === v.user_id && canCreate(user?.id);
  const len = runtime(v);
  const ready = (v.scenes ?? []).filter((s) => s.status === "klaar" && s.url);
  // Lange films: een hoogtepunten-montage voor de 9:16 deelvideo (anders duurt het exporteren minuten).
  const clips = len > 60
    ? trailerClips([v], 14)
    : ready.length ? ready.map((s) => ({ url: s.url!, start: 0, dur: s.seconds || 8 })) : v.video_url ? [{ url: v.video_url, start: 0, dur: 8 }] : [];

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 md:px-8">
      {v.status === "klaar" && playerId ? (
        <>
        {q.get("new") === "1" && user?.id === v.user_id && (
          <div className="mb-3 rounded-xl border border-[#C6FF3D]/40 bg-[#C6FF3D]/10 p-4">
            <p className="font-bold">🎉 Your film is live!</p>
            <p className="text-sm text-neutral-300">Share it now: the best rated film of the week becomes {MAIN_LABEL} and is featured on our socials.</p>
            <div className="mt-3">
              <ShareSheet at={() => timeRef.current} path={`/v/${v.id}`} title={v.title} handle={v.profiles?.handle} target={`video:${v.id}`} maker={makerName(v)} theme={v.theme}
                studio={v.profiles?.socials} label="Share for votes" kicker="Vote for my film" clips={clips} />
            </div>
          </div>
        )}
        {fromClip && playerId === routeId && (
          <p className="mb-2 text-sm font-semibold text-[#C6FF3D]">▶ Starting at {clock(startAt)}</p>
        )}
        {!fromClip && resume > 0 && playerId === routeId && restart === 0 && (
          <p className="mb-2 text-sm text-neutral-300">
            Resumed at {clock(resume)} ·{" "}
            <button onClick={() => setRestart(1)} className="font-semibold text-[#C6FF3D] hover:underline">Start over</button>
          </p>
        )}
        <EpisodePlayer key={`${routeId}:${restart}`} timeRef={timeRef} items={items} currentId={playerId} onChange={go} autoPlay start={playerId === routeId ? startAt : 0}
          end={teaser && !made ? (
            <div className="max-w-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-rose-400">Teaser · {serie?.title ?? "Series"}</p>
              <p className="mt-1 text-lg font-bold">Should episode {v.episode} be made?</p>
              <div className="mt-3 flex justify-center"><TeaserVote video={v} compact /></div>
            </div>
          ) : (
            // Einde van de film: kijkers omzetten in makers (meer content + Studio-inkomsten).
            <div className="max-w-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-[#F5C542]">🏆 {MAIN_LABEL}</p>
              <button onClick={async () => {
                track("end_rate", { target: v.id }).catch(() => {});
                if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
                setTimeout(() => document.getElementById("rate")?.scrollIntoView({ behavior: "smooth" }), 150);
              }} className="mb-3 rounded-md bg-white/10 px-4 py-1.5 text-sm font-bold hover:bg-white/20">⭐ Rate this film</button>
              <p className="mt-1 text-lg font-bold">Liked it? Make your own AI video.</p>
              <div className="mt-3 flex flex-col items-center gap-2">
                <Link href="/studio" onClick={() => track("end_cta", { target: v.id }).catch(() => {})}
                  className="rounded-md bg-[#C6FF3D] px-5 py-2 text-sm font-black text-black hover:bg-white">🎬 Create a video</Link>
                <Link href="/upload" onClick={() => track("end_cta", { target: `upload:${v.id}` }).catch(() => {})}
                  className="text-xs text-neutral-300 underline hover:text-white">or post one you already made</Link>
              </div>
              {watchNext && (
                <Link href={watchNext.href} onClick={() => track("end_next", { target: v.id }).catch(() => {})}
                  className="mt-4 flex items-center gap-3 rounded-md bg-white/10 p-2 text-left hover:bg-white/20">
                  {watchNext.poster && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={watchNext.poster} alt="" className="aspect-video w-20 shrink-0 rounded object-cover" />
                  )}
                  <span className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-widest text-neutral-400">▶ Watch next</span>
                    <span className="block truncate text-sm font-bold">{watchNext.title}</span>
                  </span>
                </Link>
              )}
            </div>
          )} />
        </>
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-neutral-900 text-neutral-400">
          {v.status === "bezig" ? "This film is still being made…" : "Making this film failed."}
        </div>
      )}
      <div key={v.id}>
        {serie && v.series_id && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <Link href={`/serie/${v.series_id}`} className="text-sm font-semibold text-rose-400 hover:underline">
              {serie.title} · {teaser ? `Teaser for episode ${v.episode}` : epLabel(v)}
            </Link>
            <span className="flex flex-wrap items-center gap-2">
            <NotifyButton seriesId={v.series_id} small />
            {next && (
              <button onClick={() => { go(next.id); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black">
                Next episode ▶
              </button>
            )}
            </span>
          </div>
        )}
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <h1 className="text-2xl font-bold md:text-3xl">{v.title}</h1>
          {owner && (
            <Link href={`/studio/${v.id}`} className="rounded bg-neutral-800 px-4 py-1.5 text-sm font-semibold hover:bg-neutral-700">✎ Edit film</Link>
          )}
        </div>
        <div className="mt-2"><AwardBadges by="video_id" id={v.id} onLoad={setAwardLabels} /></div>
        {teaser && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-600/10 p-4">
            <p className="text-xs font-bold uppercase tracking-widest text-rose-400">Teaser · {clock(len)}</p>
            <p className="mt-1 font-bold">
              {made ? `Episode ${v.episode} has been made.` : `Should episode ${v.episode} of ${serie?.title ?? "this series"} be made? Vote to greenlight it.`}
            </p>
            <div className="mt-3"><TeaserVote video={v} made={made} owner={owner} /></div>
          </div>
        )}
        {ch && ch.id === v.challenge_id && now !== null && (
          <Link href={`/challenge?id=${ch.id}`} className="mt-3 block rounded-lg border border-rose-500/40 bg-rose-600/10 p-3 text-sm hover:border-rose-400">
            {ch.winner_video_id === v.id
              ? `🏆 Winning episode of the ${monthLabel(ch.month)} Episode Challenge${ch.series ? ` · ${ch.series.title}` : ""}`
              : `🎬 Entry in the ${monthLabel(ch.month)} Episode Challenge${ch.series ? `: ${ch.series.title}, episode ${ch.episode}` : ""}`}
            {phaseOf(ch, now) === "vote" && <span className="ml-1 font-bold text-rose-300">Voting is open: rate this episode below to vote!</span>}
            {phaseOf(ch, now) === "closed" && ch.winner_video_id !== v.id && <span className="ml-1 text-neutral-400">Alternative episode.</span>}
          </Link>
        )}
        <p className="mt-1 text-sm text-neutral-400">
          {formatViews(v.views)} · {clock(len)} · {new Date(v.created_at).toLocaleDateString("en-US")} · {v.theme}
        </p>
        <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-neutral-900 p-4">
          <Link href={v.profiles?.handle ? `/m/${v.profiles.handle}` : "#"} className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full text-lg font-bold" style={{ background: avatarColor(v.profiles?.handle ?? makerName(v)) }}>{makerName(v)[0]}</div>
          <div>
            <p className="font-semibold">{makerName(v)}</p>
            <p className="text-xs text-neutral-400">{v.profiles?.level ?? "Rookie"}</p>
          </div>
          </Link>
          {v.profiles?.handle && <FollowButton handle={v.profiles.handle} />}
        </div>
        {isAdminId(user?.id) && v.user_id !== user?.id && (
          <div className="mt-2 flex flex-wrap items-center gap-4 rounded-lg border border-neutral-800 px-3 py-2">
            <span className="text-xs font-bold uppercase tracking-widest text-neutral-500">Moderator</span>
            <ConfirmButton label="Remove film" question="Remove this film for everyone?" confirmLabel="Remove"
              onConfirm={async () => {
                const e = await modAction({ action: "hide_video", video_id: v.id });
                if (!e) router.push("/");
                return e;
              }} />
            <ConfirmButton label="Block maker" question="Block this maker?" confirmLabel="Block"
              option={{ label: "also hide all their films and reviews", default: true }}
              onConfirm={async (purge) => {
                const e = await modAction({ action: "ban", user_id: v.user_id, purge });
                if (!e && purge) router.push("/");
                return e;
              }} />
          </div>
        )}
        {v.status === "klaar" && (
          <>
            {!teaser && (
              <div className="mt-4">
                <InteractionBar video={{ id: v.id, likes, maker: v.profiles?.handle ?? "" }} hideFollow />
              </div>
            )}
            <div className="mt-3">
              <ShareSheet at={() => timeRef.current} path={`/v/${v.id}`} title={v.title} handle={v.profiles?.handle} target={`video:${v.id}`} maker={makerName(v)} theme={v.theme} studio={v.profiles?.socials} award={awardLabels[0]}
                kicker={serie ? `${serie.title} · ${teaser ? `Teaser E${v.episode}` : epLabel(v)}` : undefined}
                clips={clips} />
            </div>
            <div className="mt-3"><ReportButton videoId={v.id} /></div>
            <div id="rate" className="mt-4 scroll-mt-20">
              <ReviewPanel video={{ id: v.id, publiek: 0, kenner: 0, stemmen: 0 }} />
            </div>
          </>
        )}
        <div className="mt-4 rounded-lg bg-neutral-900 p-4 text-sm">
          {v.description && <p className="whitespace-pre-line">{v.description}</p>}
          <p className={`${v.description ? "mt-3" : ""} text-neutral-400`}><span className="font-semibold text-neutral-300">Made with:</span> {v.model.startsWith("upload:") ? v.model.slice(7) || "AI" : v.model}</p>
          {v.prompt && v.prompt !== "Studio" && v.prompt !== "Uploaded" && (
            <p className="mt-1 text-neutral-400"><span className="font-semibold text-neutral-300">Prompt:</span> <em>{v.prompt}</em></p>
          )}
        </div>
        <MoreToWatch v={v} />
      </div>
    </main>
  );
}

function moreFor(all: Title[], v: CommunityVideo) {
  const pool = all.filter((t) => !t.demo && t.id !== v.id && t.id !== v.series_id);
  const handle = v.profiles?.handle;
  const mine = handle ? pool.filter((t) => t.makerHandle === handle).slice(0, 4) : [];
  const genre = pool.filter((t) => t.genre === v.theme && !mine.includes(t)).slice(0, 8 - mine.length);
  return { mine, genre, pool };
}
// Eindscherm: één titel om meteen door te kijken (maker, dan genre, dan populairste).
const suggestions = (all: Title[], v: CommunityVideo) => {
  const { mine, genre, pool } = moreFor(all, v);
  return [...mine, ...genre, ...pool];
};

// Onder de film: meer van deze maker, anders meer uit hetzelfde genre (langer kijken = meer views per bezoek).
function MoreToWatch({ v }: { v: CommunityVideo }) {
  const cat = useCatalog();
  if (!cat) return null;
  const { mine, genre } = moreFor(cat.all, v);
  const rows = [
    { title: `More from ${makerName(v)}`, items: mine },
    { title: `More ${v.theme ?? "AI films"}`, items: genre },
  ].filter((r) => r.items.length);
  if (!rows.length) return null;
  return (
    <>
      {rows.map((r) => (
        <section key={r.title} className="mt-8">
          <h2 className="text-lg font-bold">{r.title}</h2>
          <div className="mt-3 grid grid-cols-2 gap-x-2 gap-y-5 sm:grid-cols-3 md:gap-x-3 lg:grid-cols-4">
            {r.items.map((t) => <TitleCard key={t.key} t={t} grid />)}
          </div>
        </section>
      ))}
    </>
  );
}
