"use client";

import { useParams, useRouter } from "next/navigation";
import ConfirmButton from "@/components/ConfirmButton";
import { isAdminId, modAction } from "@/lib/mod-client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import InteractionBar, { FollowButton } from "@/components/InteractionBar";
import ReviewPanel from "@/components/ReviewPanel";
import { statsForVideos } from "@/lib/stats";
import { useUser } from "@/lib/supabase/useUser";
import { getSupabase } from "@/lib/supabase/client";
import { getCommunityVideo, getSeries, videosOfSeries, makerName, epLabel, sceneUrls, type CommunityVideo } from "@/lib/community";
import ScenePlayer from "@/components/ScenePlayer";
import ShareSheet from "@/components/ShareSheet";
import AwardBadges from "@/components/AwardBadges";
import { monthLabel, phaseOf } from "@/lib/challenge";
import { useNow } from "@/lib/useNow";
import { formatViews } from "@/lib/data";

export default function CommunityWatch() {
  const { id } = useParams<{ id: string }>();
  const [v, setV] = useState<CommunityVideo | null | undefined>(undefined);
  const counted = useRef(false);
  const { user } = useUser();
  const [likes, setLikes] = useState(0);
  const [awardLabels, setAwardLabels] = useState<string[]>([]);
  const [ch, setCh] = useState<{ id: string; month: string; episode: number; starts_at: string; submit_until: string; vote_until: string; closed_at: string | null; winner_video_id: string | null; series: { title: string } | null } | null>(null);
  const now = useNow(60000);
  const router = useRouter();
  const challengeId = v?.challenge_id ?? null;
  useEffect(() => {
    if (!challengeId) return;
    getSupabase()?.from("challenges").select("id,month,episode,starts_at,submit_until,vote_until,closed_at,winner_video_id,series(title)")
      .eq("id", challengeId).maybeSingle()
      .then(({ data }) => setCh(data as unknown as typeof ch));
  }, [challengeId]);
  const [serie, setSerie] = useState<{ title: string; next?: CommunityVideo } | null>(null);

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
        const i = eps.findIndex((e) => e.id === data.id);
        if (se) setSerie({ title: se.title, next: i >= 0 ? eps[i + 1] : undefined });
      }
      if (data?.status === "klaar" && !counted.current) {
        counted.current = true;
        getSupabase()?.rpc("add_view", { vid: id });
      }
    };
    load();
    return () => clearInterval(timer);
  }, [id]);

  if (v === undefined) return null;
  if (v === null) return <main className="p-10 text-center text-neutral-400">This film doesn’t exist (anymore).</main>;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-16 pt-6 md:px-8">
      {v.status === "klaar" && v.video_url ? (
        <ScenePlayer urls={sceneUrls(v)} music={v.studio?.music_url} look={v.studio?.look} />
      ) : (
        <div className="flex aspect-video w-full items-center justify-center rounded-lg bg-neutral-900 text-neutral-400">
          {v.status === "bezig" ? "This film is still being made…" : "Making this film failed."}
        </div>
      )}
      {serie && v.series_id && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Link href={`/serie/${v.series_id}`} className="text-sm font-semibold text-rose-400 hover:underline">
            {serie.title} · {epLabel(v)}
          </Link>
          {serie.next && (
            <Link href={`/v/${serie.next.id}`} className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black">
              Next episode ▶
            </Link>
          )}
        </div>
      )}
      <h1 className="mt-2 text-2xl font-bold md:text-3xl">{v.title}</h1>
      <div className="mt-2"><AwardBadges by="video_id" id={v.id} onLoad={setAwardLabels} /></div>
      {ch && now !== null && (
        <Link href={`/challenge?id=${ch.id}`} className="mt-3 block rounded-lg border border-rose-500/40 bg-rose-600/10 p-3 text-sm hover:border-rose-400">
          {ch.winner_video_id === v.id
            ? `🏆 Winning episode of the ${monthLabel(ch.month)} Episode Challenge${ch.series ? ` · ${ch.series.title}` : ""}`
            : `🎬 Entry in the ${monthLabel(ch.month)} Episode Challenge${ch.series ? `: ${ch.series.title}, episode ${ch.episode}` : ""}`}
          {phaseOf(ch, now) === "vote" && <span className="ml-1 font-bold text-rose-300">Voting is open: rate this episode below to vote!</span>}
          {phaseOf(ch, now) === "closed" && ch.winner_video_id !== v.id && <span className="ml-1 text-neutral-400">Alternative episode.</span>}
        </Link>
      )}
      <p className="mt-1 text-sm text-neutral-400">
        {formatViews(v.views)} · {new Date(v.created_at).toLocaleDateString("en-US")} · {v.theme}
      </p>
      <div className="mt-4 flex items-center justify-between gap-3 rounded-lg bg-neutral-900 p-4">
        <Link href={v.profiles?.handle ? `/m/${v.profiles.handle}` : "#"} className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-lg font-bold">{makerName(v)[0]}</div>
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
          <div className="mt-4">
            <InteractionBar video={{ id: v.id, likes, maker: v.profiles?.handle ?? "" }} hideFollow />
          </div>
          <div className="mt-3">
            <ShareSheet path={`/v/${v.id}`} title={v.title} handle={v.profiles?.handle} target={`video:${v.id}`} maker={makerName(v)} theme={v.theme} studio={v.profiles?.socials} award={awardLabels[0]}
              kicker={serie ? `${serie.title} · ${epLabel(v)}` : undefined}
              clips={(v.scenes ?? []).filter((s) => s.status === "klaar" && s.url).map((s) => ({ url: s.url!, start: 0, dur: s.seconds || 8 }))
                .concat(!(v.scenes ?? []).some((s) => s.status === "klaar" && s.url) && v.video_url ? [{ url: v.video_url, start: 0, dur: 8 }] : [])} />
          </div>
          <div className="mt-4">
            <ReviewPanel video={{ id: v.id, publiek: 0, kenner: 0, stemmen: 0 }} />
          </div>
        </>
      )}
      <div className="mt-4 rounded-lg bg-neutral-900 p-4 text-sm">
        {v.description && <p>{v.description}</p>}
        <p className="mt-3 text-neutral-400"><span className="font-semibold text-neutral-300">Made with:</span> {v.model}</p>
        <p className="mt-1 text-neutral-400"><span className="font-semibold text-neutral-300">Prompt:</span> <em>{v.prompt}</em></p>
      </div>
    </main>
  );
}
