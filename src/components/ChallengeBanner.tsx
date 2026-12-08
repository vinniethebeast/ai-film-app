"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { fetchChallenge } from "@/lib/challenge-client";
import { countdown, deadlineOf, monthLabel, phaseOf, PHASE_LABEL, type ChallengeView } from "@/lib/challenge";
import { useNow } from "@/lib/useNow";

// Homepage: de Episode Challenge van deze maand met aftelklok.
export default function ChallengeBanner() {
  const [view, setView] = useState<ChallengeView | null>(null);
  const now = useNow();

  useEffect(() => {
    fetchChallenge().then((r) => setView(r.view));
  }, []);

  if (!view || now === null) return null;
  const c = view.challenge;
  const phase = phaseOf(c, now);
  if (phase === "closed" && now - Date.parse(c.vote_until) > 7 * 864e5) return null; // oude uitslag niet eindeloos tonen
  const deadline = deadlineOf(c, phase);
  const entries = view.entries.filter((e) => !e.vetoed);
  const cta = phase === "submit" ? "Submit your episode" : phase === "vote" ? "Watch & vote" : phase === "upcoming" ? "See the brief" : "See the winner";

  return (
    <section className="mx-auto mt-8 max-w-7xl px-4 md:px-8">
      <Link href={`/challenge?id=${c.id}`}
        className="block overflow-hidden rounded-xl border border-rose-500/40 bg-gradient-to-r from-rose-600/20 via-neutral-900 to-neutral-900 p-5 hover:border-rose-400">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-rose-400">🎬 Episode Challenge · {monthLabel(c.month)}</p>
            <h2 className="mt-1 text-2xl font-black">{view.series?.title ?? "Series"} · Episode {c.episode}</h2>
            <p className="mt-1 line-clamp-2 max-w-2xl text-sm text-neutral-300">{c.brief}</p>
            <p className="mt-2 text-xs text-neutral-400">
              {phase === "closed" && view.winner
                ? `🏆 Winner: “${view.winner.title}” by ${view.winner.maker}`
                : `${entries.length} ${entries.length === 1 ? "entry" : "entries"} · the winner becomes the official episode`}
            </p>
          </div>
          <div className="text-right">
            {deadline && (
              <>
                <p className="text-xs uppercase tracking-widest text-neutral-400">{PHASE_LABEL[phase]}</p>
                <p className="font-mono text-2xl font-black tabular-nums">{countdown(Date.parse(deadline) - now)}</p>
              </>
            )}
            <span className="mt-2 inline-block rounded bg-white px-4 py-1.5 text-sm font-bold text-black">{cta}</span>
          </div>
        </div>
      </Link>
    </section>
  );
}
