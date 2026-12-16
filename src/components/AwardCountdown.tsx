"use client";

import { useNow } from "@/lib/useNow";
import { MAIN_AWARD } from "@/lib/awards";

// "Winner picked in 2d 5h": de periode sluit maandag 00:00 UTC (week) of middernacht UTC (dag).
export default function AwardCountdown() {
  const now = useNow(60_000);
  if (!now) return null;
  const d = new Date(now);
  const midnight = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1);
  const end = MAIN_AWARD === "day" ? midnight : midnight + ((7 - d.getUTCDay()) % 7) * 864e5;
  const left = Math.max(0, end - now);
  const days = Math.floor(left / 864e5);
  const hours = Math.floor((left % 864e5) / 36e5);
  const mins = Math.floor((left % 36e5) / 6e4);
  return (
    <span className="mt-1 block w-fit whitespace-nowrap rounded bg-black/40 px-2 py-0.5 normal-case tracking-normal text-neutral-200 sm:ml-2 sm:mt-0 sm:inline">
      ⏳ winner picked in {days ? `${days}d ${hours}h` : hours ? `${hours}h ${mins}m` : `${mins}m`}
    </span>
  );
}
