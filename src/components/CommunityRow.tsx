"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { latestVideos, makerName, type CommunityVideo } from "@/lib/community";
import { formatViews, formatScore } from "@/lib/data";
import { isTeaser } from "@/lib/episodes";

export function CommunityCard({ v, rating }: { v: CommunityVideo; rating?: number }) {
  return (
    <Link href={`/v/${v.id}`} className="group block w-64 shrink-0 md:w-72">
      <div className="relative aspect-video overflow-hidden rounded-md bg-neutral-800 ring-rose-500 transition group-hover:scale-[1.03] group-hover:ring-2">
        {v.video_url ? (
          <video
            src={`${v.video_url}#t=1`}
            muted
            loop
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
            onMouseEnter={(e) => e.currentTarget.play().catch(() => {})}
            onMouseLeave={(e) => e.currentTarget.pause()}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-neutral-400">
            {v.status === "bezig" ? "Being made…" : "Failed"}
          </div>
        )}
        {isTeaser(v) ? (
          <span className="absolute left-1.5 top-1.5 rounded bg-white px-1.5 text-xs font-black text-black">TEASER</span>
        ) : rating ? (
          <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 text-xs font-bold text-amber-300">★ {formatScore(rating)}</span>
        ) : (
          <span className="absolute left-1.5 top-1.5 rounded bg-rose-600 px-1.5 text-xs font-bold">NEW</span>
        )}
      </div>
      <div className="mt-2">
        <h3 className="truncate font-semibold">{v.title}</h3>
        <p className="truncate text-sm text-neutral-400">{makerName(v)}</p>
        <p className="text-xs text-neutral-500">{formatViews(v.views)} · {new Date(v.created_at).toLocaleDateString("en-US")}</p>
      </div>
    </Link>
  );
}

export default function CommunityRow() {
  const [list, setList] = useState<CommunityVideo[]>([]);
  useEffect(() => {
    latestVideos().then(setList);
  }, []);
  if (!list.length) return null;
  return (
    <section className="mt-8">
      <h2 className="mb-3 px-4 text-lg font-bold md:px-8 md:text-xl">Fresh from creators</h2>
      <div className="flex gap-4 overflow-x-auto px-4 pb-4 md:px-8 [scrollbar-width:none]">
        {list.map((v) => <CommunityCard key={v.id} v={v} />)}
      </div>
    </section>
  );
}
