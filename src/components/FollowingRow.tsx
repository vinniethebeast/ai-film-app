"use client";

import { useEffect, useState } from "react";
import { useStore } from "@/lib/store";
import { videos } from "@/lib/data";
import { videosFromHandles, type CommunityVideo } from "@/lib/community";
import VideoCard from "./VideoCard";
import { CommunityCard } from "./CommunityRow";

// Nieuwste films van makers die je volgt
export default function FollowingRow({ title = "From creators you follow" }: { title?: string }) {
  const { following } = useStore();
  const [community, setCommunity] = useState<CommunityVideo[]>([]);
  const key = following.join(",");

  useEffect(() => {
    videosFromHandles(key ? key.split(",") : []).then(setCommunity);
  }, [key]);

  const demo = videos.filter((v) => following.includes(v.maker)).sort((a, b) => a.uploadedDaysAgo - b.uploadedDaysAgo);
  if (!demo.length && !community.length) return null;

  return (
    <section className="mt-8">
      <h2 className="mb-3 px-4 text-lg font-bold md:px-8 md:text-xl">{title}</h2>
      <div className="flex gap-4 overflow-x-auto px-4 pb-4 md:px-8 [scrollbar-width:none]">
        {community.map((v) => <CommunityCard key={v.id} v={v} />)}
        {demo.map((v) => <VideoCard key={v.id} video={v} />)}
      </div>
    </section>
  );
}
