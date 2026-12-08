"use client";

import Link from "next/link";
import { useRef } from "react";
import { type Video, getMaker, formatViews, formatAge, formatDuration, formatScore, videoSrc, posterSrc } from "@/lib/data";

export default function VideoCard({ video }: { video: Video }) {
  const ref = useRef<HTMLVideoElement>(null);
  const maker = getMaker(video.maker);

  return (
    <Link
      href={`/watch/${video.id}`}
      className="group block w-64 shrink-0 md:w-72"
      onMouseEnter={() => ref.current?.play().catch(() => {})}
      onMouseLeave={() => {
        if (ref.current) {
          ref.current.pause();
          ref.current.currentTime = 0;
        }
      }}
    >
      <div className="relative aspect-video overflow-hidden rounded-md bg-neutral-800 ring-rose-500 transition group-hover:scale-[1.03] group-hover:ring-2">
        <video
          ref={ref}
          src={videoSrc(video)}
          poster={posterSrc(video)}
          muted
          loop
          playsInline
          preload="none"
          className="h-full w-full object-cover"
        />
        <span className="absolute left-1.5 top-1.5 rounded bg-black/80 px-1.5 text-xs font-bold text-amber-300" title="Publiekscijfer">
          ★ {formatScore(video.publiek)}
        </span>
        <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 text-xs">
          {formatDuration(video.durationSec)}
        </span>
      </div>
      <div className="mt-2">
        <h3 className="truncate font-semibold">{video.title}</h3>
        <p className="truncate text-sm text-neutral-400">
          {maker?.name}
          {maker?.verified && <span className="ml-1 text-rose-400" title="Geverifieerde maker">✓</span>}
        </p>
        <p className="text-xs text-neutral-500">
          {formatViews(video.views)} · {formatAge(video.uploadedDaysAgo)}
        </p>
      </div>
    </Link>
  );
}
