"use client";

import Link from "next/link";
import { MAIN_LABEL } from "@/lib/awards";
import { useEffect, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { getSupabase } from "@/lib/supabase/client";
import { canCreate } from "@/lib/creators";
import { levels } from "@/lib/levels";
import { track } from "@/lib/track";
import { useMounted } from "@/lib/progress";
import BuyCredits from "@/components/BuyCredits";

// Makers werven: wat je krijgt, hoe het werkt, wachtlijst zolang de Studio nog dicht is.
const PERKS = [
  { icon: "⬆", title: "Post free, win the week", text: "Upload a video made with any AI tool. Viewers rate it, and the best one becomes Film of the Week." },
  { icon: "📣", title: "An audience from day one", text: "The best episodes are cut into clips and posted daily on Seedreel’s TikTok, Instagram and YouTube, with your name." },
  { icon: "🎬", title: "A real studio", text: "From idea to finished episode: a director that writes the plan, consistent characters, 1080p video, voices and music." },
  { icon: "🏆", title: "Win and get seen", text: "Film of the Week and Month, the monthly Episode Challenge and the Hall of Fame." },
  { icon: "💸", title: "Earn later", text: "Fans fund your next season (seeding rounds) and brands book creators for product placement." },
];

const STEPS = ["Pitch your idea to the director", "Approve the stills", "Animate, add voices and music", "Publish: we help you get it seen"];

export default function CreatorsPitch({ fromStudio = false }: { fromStudio?: boolean }) {
  const { user, loading } = useUser();
  const mounted = useMounted();
  const [justJoined, setJoined] = useState(false);
  const joined = justJoined || (mounted && Boolean(user) && localStorage.getItem("sr_waitlist") === user?.id);
  const open = canCreate(user?.id);

  const join = async () => {
    if (!user) return;
    await track("waitlist", { target: "studio" });
    localStorage.setItem("sr_waitlist", user.id);
    setJoined(true);
  };

  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-12 md:px-8">
      {fromStudio && (
        <div className="mb-8 rounded-xl border border-[#F5C542]/40 bg-[#F5C542]/10 p-4">
          <p className="font-bold">🎬 The Seedreel Studio opens step by step.</p>
          <p className="mt-1 text-sm text-neutral-300">
            {user ? "Join the waitlist below. " : "Log in to join the waitlist. "}
            Made a video with another AI tool? <Link href="/upload" className="font-semibold text-[#F5C542] underline">Post it now for free</Link> and compete for {MAIN_LABEL}.
          </p>
        </div>
      )}
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#C6FF3D]">For creators</p>
      <h1 className="mt-2 text-4xl font-black md:text-5xl">Make the AI series people binge.</h1>
      <p className="mt-3 max-w-2xl text-lg text-neutral-300">
        Seedreel is where AI filmmakers publish series with real stories, and where viewers find them.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-3">
        <Link href="/upload" className="inline-block rounded-md bg-[#F5C542] px-6 py-3 font-bold text-black">🏆 Post your AI video free</Link>
        {loading ? null : open ? (
          <Link href="/studio" className="inline-block rounded-md bg-[#C6FF3D] px-6 py-3 font-bold text-black">Open the Studio</Link>
        ) : !user ? (
          <Link href="/login" onClick={() => localStorage.setItem("sr_after_login", "/creators")} className="inline-block rounded-md border border-[#C6FF3D]/60 px-6 py-3 font-bold text-[#C6FF3D]">
            Studio waitlist
          </Link>
        ) : joined ? (
          <p className="inline-block rounded-md bg-neutral-900 px-5 py-3 font-semibold text-[#C6FF3D]">✓ You’re on the waitlist. We’ll let you in soon.</p>
        ) : (
          <button onClick={join} className="rounded-md border border-[#C6FF3D]/60 px-6 py-3 font-bold text-[#C6FF3D]">Join the Studio waitlist</button>
        )}
      </div>

      {user && !open && <div className="mt-6 max-w-2xl"><BuyCredits back="/studio" /></div>}

      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {PERKS.map((p) => (
          <div key={p.title} className="rounded-xl bg-neutral-900 p-5">
            <p className="text-2xl">{p.icon}</p>
            <h2 className="mt-2 font-bold">{p.title}</h2>
            <p className="mt-1 text-sm text-neutral-400">{p.text}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-12 text-2xl font-black">How it works</h2>
      <ol className="mt-4 grid gap-3 md:grid-cols-4">
        {STEPS.map((s, i) => (
          <li key={s} className="rounded-xl bg-neutral-900 p-4">
            <p className="text-3xl font-black text-[#C6FF3D]">{i + 1}</p>
            <p className="mt-1 text-sm">{s}</p>
          </li>
        ))}
      </ol>

      <h2 className="mt-12 text-2xl font-black">Grow from Rookie to Legend</h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {levels.map((l, i) => (
          <span key={l.name} className="rounded-full bg-neutral-900 px-4 py-2 text-sm">
            <b className={i === levels.length - 1 ? "text-[#C6FF3D]" : ""}>{l.name}</b>
            {l.need.followers > 0 && <span className="text-neutral-400"> · {l.need.followers.toLocaleString("en-US")} followers</span>}
          </span>
        ))}
      </div>

      <p className="mt-12 text-sm text-neutral-500">
        Every film is labelled as AI-generated. Read the <Link href="/terms" className="underline">terms</Link>.
      </p>
    </main>
  );
}

// Voor beheer: hoeveel makers op de wachtlijst staan.
export function useWaitlist() {
  const [list, setList] = useState<{ user_id: string; created_at: string }[]>([]);
  useEffect(() => {
    getSupabase()?.from("events").select("user_id,created_at").eq("type", "waitlist").order("created_at", { ascending: false }).limit(1000)
      .then(({ data }) => setList((data ?? []).filter((x) => x.user_id) as typeof list));
  }, []);
  return list;
}
