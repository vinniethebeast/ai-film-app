"use client";

import { useState } from "react";
import { moveToSeries, type CommunityVideo, type Series } from "@/lib/community";
import { countsAsEpisode } from "@/lib/episodes";

// Verplaats een bestaande film naar een serie + seizoen (aflevering = volgende vrije nummer).
export default function SeriesAssign({ video, series, all, onMoved }: { video: CommunityVideo; series: Series[]; all: CommunityVideo[]; onMoved: () => void }) {
  const [season, setSeason] = useState(video.season ?? 1);
  const [busy, setBusy] = useState(false);

  async function move(seriesId: string | null, s: number) {
    setBusy(true);
    const ep = seriesId
      ? Math.max(0, ...all.filter((v) => v.id !== video.id && v.series_id === seriesId && v.season === s).map((v) => v.episode ?? 0)) + 1
      : null;
    await moveToSeries(video.id, seriesId, seriesId ? s : null, ep);
    setBusy(false);
    onMoved();
  }

  const cls = "rounded bg-neutral-800 px-2 py-1 text-xs";
  return (
    <div className="flex items-center gap-1">
      <select disabled={busy} className={cls} value={video.series_id ?? ""} onChange={(e) => move(e.target.value || null, season)}>
        <option value="">Standalone film</option>
        {series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
      </select>
      {video.series_id && (
        <>
          <input disabled={busy} type="number" min={1} max={99} className={`${cls} w-14`} value={season} title="Season"
            onChange={(e) => setSeason(Math.max(1, Number(e.target.value) || 1))}
            onBlur={() => season !== video.season && move(video.series_id, season)} />
          <span className="text-xs text-neutral-500" title="Episodes need 5+ minutes; shorter videos are teasers">{countsAsEpisode(video) ? `E${video.episode}` : `Teaser E${video.episode}`}</span>
        </>
      )}
    </div>
  );
}
