"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { track } from "@/lib/track";

// Persoonlijke profiellink (deepreel/@handle) om in je bio op TikTok/Insta te zetten.
// Met `stats` zie je ook hoeveel bezoekers en aanmeldingen via jouw links kwamen.
export default function ProfileLink({ handle, stats = false }: { handle: string; stats?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [n, setN] = useState<{ visits: number; signups: number; shares: number } | null>(null);
  const [url, setUrl] = useState(`/@${handle}`);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(`${location.origin}/@${handle}?ref=bio&by=${handle}`);
    if (!stats) return;
    (async () => {
      const sb = getSupabase();
      if (!sb) return;
      const count = async (type: string) =>
        (await sb.from("events").select("id", { count: "exact", head: true }).eq("by_handle", handle).eq("type", type)).count ?? 0;
      const [visits, signups, shares] = await Promise.all([count("visit"), count("signup"), count("share")]);
      setN({ visits, signups, shares });
    })();
  }, [handle, stats]);

  const copy = async () => {
    await navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    track("share", { platform: "profile-link", target: `maker:${handle}`, by: handle });
  };

  return (
    <div className="rounded-lg bg-neutral-900 p-4">
      <p className="text-sm font-semibold">Your profile link</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <code className="truncate rounded bg-neutral-800 px-3 py-1.5 text-sm">{url.replace(/^https?:\/\//, "").split("?")[0]}</code>
        <button onClick={copy} className="rounded bg-rose-600 px-3 py-1.5 text-sm font-bold">{copied ? "Copied ✓" : "Copy"}</button>
      </div>
      <p className="mt-2 text-xs text-neutral-500">Put it in your TikTok, Instagram or YouTube bio. Every share of your films also links here.</p>
      {n && (
        <p className="mt-2 text-sm text-neutral-300">
          Via your links: <b>{n.visits}</b> visits · <b>{n.signups}</b> sign-ups · <b>{n.shares}</b> shares
        </p>
      )}
    </div>
  );
}

export function ShareProfileButton({ handle }: { handle: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(`${location.origin}/@${handle}?ref=link&by=${handle}`);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        track("share", { platform: "link", target: `maker:${handle}`, by: handle });
      }}
      className="rounded bg-neutral-800 px-4 py-1.5 text-sm font-semibold hover:bg-neutral-700"
    >
      {copied ? "Link copied ✓" : "↗ Share profile"}
    </button>
  );
}
