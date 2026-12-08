"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { actions, useStore } from "@/lib/store";
import { statsForVideos } from "@/lib/stats";
import { useUser } from "@/lib/supabase/useUser";
import { studioApi } from "@/lib/studio-client";
import { clock, EPISODE_MIN_SECONDS, GREENLIGHT_VOTES } from "@/lib/episodes";
import type { CommunityVideo } from "@/lib/community";

// Teaser = korte clip voor een (geplande) aflevering. Kijkers stemmen of die aflevering gemaakt wordt.
export default function TeaserVote({ video, base, made, owner, compact }: {
  video: CommunityVideo;
  base?: number; // stemmen van anderen (zonder die van jou)
  made?: { id: string } | null; // de volle aflevering, als die er al is
  owner?: boolean;
  compact?: boolean;
}) {
  const { user } = useUser();
  const s = useStore();
  const [others, setOthers] = useState<number | null>(base ?? null);
  useEffect(() => {
    if (base !== undefined) return;
    statsForVideos([video.id], user?.id).then((st) => setOthers(st[video.id]?.likes ?? 0));
  }, [video.id, user?.id, base]);

  const mine = Boolean(user) && s.votes[video.id] === 1;
  const total = (base ?? others ?? 0) + (mine ? 1 : 0);
  const green = total >= GREENLIGHT_VOTES;
  const pct = Math.min(100, (total / GREENLIGHT_VOTES) * 100);

  if (made)
    return (
      <Link href={`/v/${made.id}`} className="inline-block rounded bg-emerald-600/20 px-3 py-1.5 text-sm font-semibold text-emerald-300 hover:bg-emerald-600/30">
        ✓ Made · watch the full episode
      </Link>
    );

  return (
    <div className={compact ? "space-y-1.5" : "space-y-2"}>
      <div className="flex flex-wrap items-center gap-2">
        {user ? (
          <button onClick={() => actions.vote(video.id, 1)}
            className={`rounded-full px-4 py-1.5 text-sm font-bold ${mine ? "bg-emerald-600 text-white" : "bg-white text-black hover:bg-neutral-200"}`}>
            {mine ? "👍 You voted" : "👍 Make this episode"}
          </button>
        ) : (
          <Link href="/login" className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black">👍 Log in to vote</Link>
        )}
        <span className="text-sm text-neutral-300">
          {green ? "🟢 Greenlit by viewers" : `${total}/${GREENLIGHT_VOTES} votes to greenlight`}
        </span>
      </div>
      <div className="h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-neutral-800">
        <div className={`h-full ${green ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${pct}%` }} />
      </div>
      {owner && <MakeEpisodeButton video={video} green={green} />}
    </div>
  );
}

// Voor de maker: start een studio-project voor de volle aflevering, met de scènes van de teaser als begin.
export function MakeEpisodeButton({ video, green }: { video: CommunityVideo; green?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function make() {
    setBusy(true);
    setErr("");
    const r = await studioApi<{ id: string }>("", "POST", {
      title: video.title, theme: video.theme, series_id: video.series_id, season: video.season ?? 1, episode: video.episode, from_video_id: video.id,
    });
    if (r.error) {
      setBusy(false);
      return setErr(r.error);
    }
    router.push(`/studio/${r.data!.id}`);
  }
  return (
    <div>
      <button onClick={make} disabled={busy}
        className={`rounded px-3 py-1.5 text-sm font-bold disabled:opacity-50 ${green ? "bg-rose-600 hover:bg-rose-500" : "bg-neutral-800 hover:bg-neutral-700"}`}>
        {busy ? "One moment…" : "🎬 Make the full episode"}
      </button>
      <p className="mt-1 text-xs text-neutral-500">Starts a studio project with this teaser’s scenes. It becomes an episode from {clock(EPISODE_MIN_SECONDS)}.</p>
      {err && <p className="mt-1 text-xs text-rose-400">{err}</p>}
    </div>
  );
}
