"use client";

import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { profileByHandle, videosFromHandles, type CommunityVideo, type PublicProfile } from "@/lib/community";
import { FollowButton } from "@/components/InteractionBar";
import { CommunityCard } from "@/components/CommunityRow";
import { formatViews } from "@/lib/data";

export default function MakerProfile() {
  const { handle } = useParams<{ handle: string }>();
  const [p, setP] = useState<PublicProfile | null | undefined>(undefined);
  const [list, setList] = useState<CommunityVideo[]>([]);

  useEffect(() => {
    profileByHandle(handle).then(setP);
    videosFromHandles([handle]).then(setList);
  }, [handle]);

  if (p === undefined) return null;
  if (p === null) return <main className="p-10 text-center text-neutral-400">Deze maker bestaat niet.</main>;
  const name = p.name || p.handle;
  const views = list.reduce((s, v) => s + v.views, 0);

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
            <span className="rounded-full bg-rose-600/20 px-3 py-1 text-rose-300">{p.level}</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{list.length} films</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{formatViews(views)}</span>
          </div>
        </div>
      </div>
      <h2 className="mb-4 mt-10 text-xl font-bold">Films</h2>
      {list.length ? (
        <div className="flex flex-wrap gap-6">{list.map((v) => <CommunityCard key={v.id} v={v} />)}</div>
      ) : (
        <p className="text-neutral-400">Nog geen films.</p>
      )}
    </main>
  );
}
