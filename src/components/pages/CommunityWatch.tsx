"use client";

import { useParams } from "next/navigation";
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
import { formatViews } from "@/lib/data";

export default function CommunityWatch() {
  const { id } = useParams<{ id: string }>();
  const [v, setV] = useState<CommunityVideo | null | undefined>(undefined);
  const counted = useRef(false);
  const { user } = useUser();
  const [likes, setLikes] = useState(0);
  const [awardLabels, setAwardLabels] = useState<string[]>([]);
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
