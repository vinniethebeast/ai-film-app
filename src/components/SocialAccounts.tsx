"use client";

import { useEffect, useState } from "react";
import { connectInstagram, socialStatus, type SocialStatus } from "@/lib/social-client";

// Beheer: officiële accounts koppelen voor automatisch posten.
export default function SocialAccounts() {
  const [s, setS] = useState<SocialStatus | null>(null);
  const [err, setErr] = useState("");
  const [msg] = useState(() => (typeof window === "undefined" ? "" : new URLSearchParams(location.search).get("social") ?? ""));
  useEffect(() => {
    socialStatus().then(setS).catch((e) => setErr(e.message));
  }, []);
  const ig = s?.instagram;
  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">Official accounts <span className="text-sm font-normal text-neutral-400">· post from here</span></h2>
      {msg && <p className="mt-2 rounded bg-neutral-800 p-2 text-sm">{msg}</p>}
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
      {s && !s.sql && <p className="mt-2 text-sm text-amber-300">Run supabase/17_social.sql in Supabase first.</p>}
      <ul className="mt-3 space-y-2 text-sm">
        <li className="flex flex-wrap items-center justify-between gap-2 rounded bg-neutral-800 p-3">
          <span><b>Instagram</b> {ig?.account ? <span className="text-[#C6FF3D]">connected @{ig.account.username}</span> : <span className="text-neutral-400">not connected</span>}</span>
          {ig && !ig.configured ? (
            <span className="text-xs text-neutral-400">Add IG_APP_ID and IG_APP_SECRET in Vercel</span>
          ) : (
            <button onClick={() => connectInstagram().catch((e) => setErr(e.message))} className="rounded bg-neutral-700 px-3 py-1.5 font-semibold hover:bg-neutral-600">
              {ig?.account ? "Reconnect" : "Connect"}
            </button>
          )}
        </li>
        <li className="flex justify-between rounded bg-neutral-800 p-3"><span><b>YouTube</b> <span className="text-neutral-400">post by hand for now (API approval needed)</span></span></li>
        <li className="flex justify-between rounded bg-neutral-800 p-3"><span><b>TikTok</b> <span className="text-neutral-400">post by hand for now (API approval needed)</span></span></li>
      </ul>
    </section>
  );
}
