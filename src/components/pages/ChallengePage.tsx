"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { fetchChallenge, type ChallengeResponse } from "@/lib/challenge-client";
import { countdown, deadlineOf, monthLabel, phaseOf, PHASE_LABEL, type Entry } from "@/lib/challenge";
import { useNow } from "@/lib/useNow";
import { useUser } from "@/lib/supabase/useUser";
import { canCreate } from "@/lib/creators";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { studioApi } from "@/lib/studio-client";
import CharacterManager from "@/components/CharacterManager";
import { formatScore } from "@/lib/data";
import ShareSheet from "@/components/ShareSheet";

function EntryCard({ e, rank, winner }: { e: Entry; rank?: number; winner?: boolean }) {
  return (
    <Link href={`/v/${e.video_id}`}
      className={`flex gap-3 rounded-lg p-3 hover:bg-neutral-800 ${winner ? "border border-amber-400/50 bg-amber-500/10" : "bg-neutral-900"}`}>
      {rank !== undefined && <span className={`w-7 pt-1 text-center text-2xl font-black ${rank <= 3 ? "text-rose-500" : "text-neutral-500"}`}>{rank}</span>}
      {e.video_url && <video src={`${e.video_url}#t=1`} preload="metadata" muted playsInline className="aspect-video w-36 shrink-0 rounded object-cover" />}
      <div className="min-w-0 flex-1">
        {winner && <p className="text-xs font-bold uppercase tracking-widest text-amber-400">🏆 Official episode</p>}
        <p className="truncate font-semibold">{e.title}</p>
        <p className="truncate text-sm text-neutral-400">by {e.maker}</p>
        <p className="mt-1 text-xs text-neutral-400">
          {e.votes ? `★ ${formatScore(e.avg)} (${e.votes} ${e.votes === 1 ? "rating" : "ratings"})` : "No ratings yet"} · 👍 {e.likes} · {e.views} views
        </p>
      </div>
    </Link>
  );
}

export default function ChallengePage() {
  const id = useSearchParams().get("id");
  const router = useRouter();
  const now = useNow();
  const { user } = useUser();
  const [data, setData] = useState<ChallengeResponse | null>(null);
  const [mine, setMine] = useState<CommunityVideo[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => fetchChallenge(id).then(setData), [id]);
  useEffect(() => {
    load();
  }, [load]);
  useEffect(() => {
    if (user) myVideos(user.id).then(setMine);
  }, [user]);

  if (!data || now === null) return <main className="p-10 text-center text-neutral-400">Loading…</main>;
  const view = data.view;
  if (!view) {
    return (
      <main className="mx-auto max-w-3xl px-4 pt-16 text-center">
        <h1 className="text-3xl font-black">🎬 Episode Challenge</h1>
        <p className="mt-3 text-neutral-400">Every month one open series, and everyone can make the next episode. The next challenge is coming soon.</p>
      </main>
    );
  }

  const c = view.challenge;
  const phase = phaseOf(c, now);
  const deadline = deadlineOf(c, phase);
  const entries = view.entries.filter((e) => !e.vetoed);
  const myEntry = mine.find((v) => v.challenge_id === c.id && v.status === "klaar");
  const myDraft = mine.find((v) => v.challenge_id === c.id && v.status === "concept");
  const ranked = phase === "submit" ? [...entries].sort((a, b) => b.created_at.localeCompare(a.created_at)) : entries;
  const alternatives = entries.filter((e) => e.video_id !== c.winner_video_id);

  async function enter() {
    if (!user) return router.push("/login");
    setBusy(true);
    setErr("");
    const r = await studioApi<{ id: string }>("", "POST", {
      title: `${view!.series?.title ?? "Series"} · Episode ${c.episode}`,
      challenge_id: c.id,
    });
    setBusy(false);
    if (r.error) return setErr(r.error);
    router.push(`/studio/${r.data!.id}`);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 md:px-8">
      <section className="rounded-xl border border-rose-500/40 bg-gradient-to-br from-rose-600/20 to-neutral-900 p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-rose-400">🎬 Episode Challenge · {monthLabel(c.month)}</p>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h1 className="text-3xl font-black md:text-4xl">{view.series?.title ?? "Series"}</h1>
          <ShareSheet icon path={`/challenge?id=${c.id}`} title={`Episode Challenge: make the next episode of ${view.series?.title ?? "this series"}`}
            target={`challenge:${c.id}`} clips={[]} label="Share challenge" />
        </div>
        <p className="text-lg font-semibold text-neutral-200">Season {c.season}, Episode {c.episode}</p>
        {view.series?.description && <p className="mt-2 max-w-2xl text-neutral-300">{view.series.description}</p>}
        <div className="mt-4 rounded-lg bg-black/30 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-neutral-400">The brief</p>
          <p className="mt-1 whitespace-pre-line">{c.brief}</p>
        </div>
        <div className="mt-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-widest text-neutral-400">{PHASE_LABEL[phase]}</p>
            <p className="font-mono text-3xl font-black tabular-nums">{deadline ? countdown(Date.parse(deadline) - now) : c.winner_video_id ? "Winner chosen" : "Results soon"}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {view.series && (
              <Link href={`/serie/${view.series.id}`} className="rounded bg-neutral-800 px-4 py-2 text-sm font-semibold hover:bg-neutral-700">Watch the series</Link>
            )}
            {phase === "submit" && (
              myEntry ? (
                <Link href={`/v/${myEntry.id}`} className="rounded bg-white px-5 py-2 font-bold text-black">Your entry ✓</Link>
              ) : myDraft ? (
                <Link href={`/studio/${myDraft.id}`} className="rounded bg-rose-600 px-5 py-2 font-bold">Continue your episode</Link>
              ) : user && !canCreate(user.id) ? (
                <span className="text-sm text-neutral-400">Making films opens to everyone soon.</span>
              ) : (
                <button onClick={enter} disabled={busy} className="rounded bg-rose-600 px-5 py-2 font-bold disabled:opacity-50">
                  {busy ? "One moment…" : user ? "Make your episode" : "Log in to take part"}
                </button>
              )
            )}
          </div>
        </div>
        {err && <p className="mt-3 text-sm text-rose-300">{err}</p>}
      </section>

      <section className="mt-6 grid gap-3 text-sm md:grid-cols-3">
        {[
          ["1 · Make", "Weeks 1-3: make your version of the episode in the Studio, with the fixed cast. One entry per maker."],
          ["2 · Vote", "Last week: everyone watches the entries and rates them with stars. Experts count extra."],
          ["3 · Canon", "The winner becomes the official episode, joins the series trailer and wins Series of the Month. Other entries stay as alternative episodes."],
        ].map(([t, d]) => (
          <div key={t} className="rounded-lg bg-neutral-900 p-4">
            <p className="font-bold">{t}</p>
            <p className="mt-1 text-neutral-400">{d}</p>
          </div>
        ))}
      </section>

      <div className="mt-6">
        <CharacterManager seriesId={c.series_id} editable={false} />
      </div>

      {phase === "closed" && view.winner && (
        <section className="mt-8">
          <h2 className="text-xl font-bold">🏆 Winner</h2>
          <div className="mt-3"><EntryCard e={view.winner} winner /></div>
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-xl font-bold">
          {phase === "closed" ? "Alternative episodes" : phase === "vote" ? "Current standings" : "Entries"}{" "}
          <span className="text-base font-normal text-neutral-400">({phase === "closed" ? alternatives.length : entries.length})</span>
        </h2>
        {phase === "vote" && <p className="mt-1 text-sm text-neutral-400">Open an episode and rate it with stars to vote.</p>}
        {(phase === "closed" ? alternatives : ranked).length === 0 ? (
          <p className="mt-3 text-neutral-400">{phase === "submit" ? "No entries yet. Be the first!" : "No entries."}</p>
        ) : (
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {(phase === "closed" ? alternatives : ranked).map((e, i) => (
              <EntryCard key={e.video_id} e={e} rank={phase === "vote" ? i + 1 : undefined} />
            ))}
          </div>
        )}
      </section>

      {data.past.length > 0 && (
        <section className="mt-10">
          <h2 className="text-xl font-bold">Past challenges</h2>
          <ul className="mt-3 space-y-2">
            {data.past.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-neutral-900 p-3 text-sm">
                <Link href={`/challenge?id=${p.id}`} className="font-semibold hover:underline">{monthLabel(p.month)} · {p.series_title}</Link>
                {p.winner_video_id ? (
                  <Link href={`/v/${p.winner_video_id}`} className="text-neutral-300 hover:underline">🏆 {p.winner_title} · {p.winner_maker}</Link>
                ) : (
                  <span className="text-neutral-500">No winner</span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
