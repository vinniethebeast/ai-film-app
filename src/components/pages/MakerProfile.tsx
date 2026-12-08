"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { profileByHandle, videosFromHandles, type CommunityVideo, type PublicProfile } from "@/lib/community";
import { FollowButton } from "@/components/InteractionBar";
import { CommunityCard } from "@/components/CommunityRow";
import { formatViews, formatScore } from "@/lib/data";
import SortToggle, { type SortMode } from "@/components/SortToggle";
import { statsForVideos, followerCount, type VideoStats } from "@/lib/stats";
import { levelFor } from "@/lib/levels";

export default function MakerProfile() {
  const { handle } = useParams<{ handle: string }>();
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  const [list, setList] = useState<CommunityVideo[]>([]);
  const [stats, setStats] = useState<Record<string, VideoStats>>({});
  const [mode, setMode] = useState<SortMode>("nieuw");
  const [followers, setFollowers] = useState(0);

  useEffect(() => {
    profileByHandle(handle).then(setP);
    followerCount(handle).then(setFollowers);
    videosFromHandles([handle], 200).then(async (l) => {
      setList(l);
      setStats(await statsForVideos(l.map((v) => v.id)));
    });
  }, [handle]);

  if (p === undefined) return null;
  if (p === null) return <main className="p-10 text-center text-neutral-400">Deze maker bestaat niet.</main>;
  const name = p.name || p.handle;
  const views = list.reduce((s, v) => s + v.views, 0);
  const rated = Object.values(stats).filter((x) => x.stemmen);
  const n = rated.reduce((t, x) => t + x.stemmen, 0);
  const avg = n ? rated.reduce((t, x) => t + x.publiek * x.stemmen, 0) / n : 0;
  const level = levelFor({ films: list.length, views, followers, avg, ratings: n, likes: Object.values(stats).reduce((t, x) => t + x.likes, 0) }).current.name;
  const sorted = [...list].sort((a, b) =>
    mode === "nieuw" ? b.created_at.localeCompare(a.created_at) : (stats[b.id]?.publiek ?? 0) - (stats[a.id]?.publiek ?? 0),
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-10 md:px-8">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-rose-600 text-4xl font-black">{name[0].toUpperCase()}</div>
        <div>
          <h1 className="text-3xl font-black">{name}</h1>
          <p className="text-neutral-400">@{p.handle}</p>
          {p.bio && <p className="mt-2 max-w-xl">{p.bio}</p>}
          <div className="mt-3"><FollowButton handle={p.handle} /></div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-rose-600/20 px-3 py-1 text-rose-300">{level}</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{followers.toLocaleString("nl-NL")} volgers</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{list.length} films</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{formatViews(views)}</span>
            {avg > 0 && <span className="rounded-full bg-neutral-800 px-3 py-1 text-amber-300">★ {formatScore(avg)} gemiddeld</span>}
          </div>
        </div>
      </div>
      <div className="mb-4 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Films</h2>
        <SortToggle value={mode} onChange={setMode} />
      </div>
      {list.length ? (
        <div className="flex flex-wrap gap-6">{sorted.map((v) => <CommunityCard key={v.id} v={v} rating={stats[v.id]?.publiek} />)}</div>
      ) : (
        <p className="text-neutral-400">Nog geen films.</p>
      )}
    </main>
  );
}
