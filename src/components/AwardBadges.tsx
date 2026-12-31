"use client";

import { useEffect, useState } from "react";
import { AWARD_LABEL, prettyPeriod, type Award } from "@/lib/awards";
import { awardsWhere, hallOfFame } from "@/lib/awards-client";

// Prijzen als badges. Op profiel (user), film (video) of serie (series).
export default function AwardBadges({ by, id, onLoad }: { by: "user_id" | "video_id" | "series_id"; id: string; onLoad?: (labels: string[]) => void }) {
  const [awards, setAwards] = useState<Award[]>([]);
  const [hall, setHall] = useState(false);

  useEffect(() => {
    (async () => {
      const a = await awardsWhere(by, id);
      const h = by === "user_id" ? false : by === "video_id" ? (await hallOfFame()).films.has(id) : (await hallOfFame()).series.has(id);
      setAwards(a);
      setHall(h);
      onLoad?.([...(h ? [AWARD_LABEL.hall.label] : []), ...a.map((x) => AWARD_LABEL[x.kind].label)]);
    })();
  }, [by, id, onLoad]);

  if (!awards.length && !hall) return null;

  // Op een profiel: tellingen per soort prijs.
  if (by === "user_id") {
    const counts = awards.reduce<Record<string, number>>((m, a) => ((m[a.kind] = (m[a.kind] ?? 0) + 1), m), {});
    return (
      <div className="flex flex-wrap gap-2">
        {(["month", "series_month", "week", "day"] as const).filter((k) => counts[k]).map((k) => (
          <span key={k} className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-sm text-amber-200">
            {AWARD_LABEL[k].icon} {counts[k]}× {AWARD_LABEL[k].label}
          </span>
        ))}
      </div>
    );
  }

  return (
    <div className="flex flex-wrap gap-2">
      {hall && (
        <span className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-sm text-amber-200">
          {AWARD_LABEL.hall.icon} {AWARD_LABEL.hall.label}
        </span>
      )}
      {awards.map((a) => (
        <span key={a.id} className="rounded-full border border-amber-400/40 bg-amber-500/10 px-3 py-1 text-sm text-amber-200">
          {AWARD_LABEL[a.kind].icon} {AWARD_LABEL[a.kind].label} · {prettyPeriod(a.period)}
        </span>
      ))}
    </div>
  );
}
