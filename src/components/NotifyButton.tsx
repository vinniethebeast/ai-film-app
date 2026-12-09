"use client";

import { useState } from "react";
import { seriesState, setSeriesPush, type PushState } from "@/lib/push-client";
import { useMounted } from "@/lib/progress";

// Bel: melding bij een nieuwe aflevering van deze serie.
export default function NotifyButton({ seriesId, small }: { seriesId: string; small?: boolean }) {
  const mounted = useMounted();
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  if (!mounted) return null;
  const cur = state ?? seriesState(seriesId);
  if (cur === "unsupported") return null;

  const click = async () => {
    setMsg("");
    if (cur === "ios-install") return setMsg("On iPhone: tap Share → Add to Home Screen, open Seedreel from there, then tap the bell.");
    if (cur === "denied") return setMsg("Notifications are blocked. Allow them for this site in your browser settings.");
    setBusy(true);
    try {
      setState(await setSeriesPush(seriesId, cur !== "on"));
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="relative inline-flex flex-col">
      <button onClick={click} disabled={busy}
        className={`rounded ${small ? "px-3 py-1.5 text-sm" : "px-4 py-2 text-sm"} font-semibold disabled:opacity-50 ${cur === "on" ? "bg-neutral-800 text-[#C6FF3D]" : "bg-neutral-800 hover:bg-neutral-700"}`}>
        {cur === "on" ? "🔔 Notifications on" : "🔔 Notify me of new episodes"}
      </button>
      {msg && <span className="mt-1 max-w-xs text-xs text-neutral-400">{msg}</span>}
    </span>
  );
}
