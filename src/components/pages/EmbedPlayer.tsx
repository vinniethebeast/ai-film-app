"use client";

import { useParams, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import EpisodePlayer from "@/components/EpisodePlayer";
import { getCommunityVideo, toPlayItem, type CommunityVideo } from "@/lib/community";
import { track } from "@/lib/track";
import { getSupabase } from "@/lib/supabase/client";

// Vult het hele iframe (ligt over kopbalk en footer heen).
export default function EmbedPlayer() {
  const { id } = useParams<{ id: string }>();
  const start = Math.max(0, Number(useSearchParams().get("t")) || 0); // ?t=90: begin op 1:30
  const [v, setV] = useState<CommunityVideo | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    Promise.race([getCommunityVideo(id), new Promise<null>((r) => setTimeout(() => r(null), 12000))]).then((x) => {
      if (!alive) return;
      setV(x);
      // Ook kijken via een insluiting telt als weergave.
      if (x?.status === "klaar") getSupabase()?.rpc("add_view", { vid: x.id });
    }).catch(() => alive && setV(null));
    track("embed", { target: id, ref: document.referrer ? new URL(document.referrer).hostname : null }).catch(() => {});
    return () => {
      alive = false;
    };
  }, [id]);

  const items = useMemo(() => (v && v.status === "klaar" ? [toPlayItem(v)].filter((i) => i.scenes.length) : []), [v]);
  const watch = `/v/${id}?ref=embed`;

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black">
      {v === undefined ? null : !items.length ? (
        <a href="/" target="_blank" rel="noopener" className="text-sm text-neutral-400 underline">This film isn’t available. Watch AI films on Seedreel</a>
      ) : (
        <div className="relative w-full">
          <EpisodePlayer items={items} currentId={items[0].id} start={start}
            end={
              <div className="max-w-xs text-center">
                <p className="text-lg font-bold">More AI films on Seedreel</p>
                <a href={watch} target="_blank" rel="noopener" className="mt-3 inline-block rounded-md bg-[#C6FF3D] px-5 py-2 text-sm font-black text-black hover:bg-white">Watch on Seedreel</a>
              </div>
            } />
          <a href={watch} target="_blank" rel="noopener" title={`${v?.title} on Seedreel`}
            className="absolute left-2 top-2 z-10 rounded bg-black/60 px-2 py-1 text-xs font-bold text-white hover:bg-black/80">
            <span className="text-[#C6FF3D]">seed</span>reel ↗
          </a>
        </div>
      )}
    </div>
  );
}
