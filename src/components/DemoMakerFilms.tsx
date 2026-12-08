"use client";

import { useState } from "react";
import VideoCard from "./VideoCard";
import SortToggle, { type SortMode } from "./SortToggle";
import { videosByMaker } from "@/lib/data";

export default function DemoMakerFilms({ handle }: { handle: string }) {
  const [mode, setMode] = useState<SortMode>("nieuw");
  const list = [...videosByMaker(handle)].sort((a, b) =>
    mode === "nieuw" ? a.uploadedDaysAgo - b.uploadedDaysAgo : b.publiek - a.publiek,
  );
  return (
    <>
      <div className="mb-4 mt-10 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">Films</h2>
        <SortToggle value={mode} onChange={setMode} />
      </div>
      <div className="flex flex-wrap gap-6">{list.map((v) => <VideoCard key={v.id} video={v} />)}</div>
    </>
  );
}
