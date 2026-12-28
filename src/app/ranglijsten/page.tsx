"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { rankedFilms, type Ranked } from "@/lib/featured";
import { getSupabase } from "@/lib/supabase/client";
import { makerName } from "@/lib/community";
import { formatScore, formatViews } from "@/lib/data";
import { seedreelScore, levelFor, type CreatorStats } from "@/lib/levels";
import { GENRES } from "@/lib/genres";

// Ranglijsten met echte films en makers. Makers met Seedreel-score: ook voor merken die makers zoeken.
type Maker = { id: string; handle: string | null; name: string; stats: CreatorStats; score: number; top: Ranked };

const still = (r: Ranked) => (r.v.scenes ?? []).find((s) => s.status === "klaar" && s.still)?.still;

export default function Ranglijsten() {
  return (
    <Suspense>
      <Rankings />
    </Suspense>
  );
}

const PERIODS = { week: 7, month: 30, all: 0 } as const;
type Period = keyof typeof PERIODS;

function Rankings() {
  const params = useSearchParams();
  const [films, setFilms] = useState<Ranked[] | null>(null);
  const [followers, setFollowers] = useState<Record<string, number>>({});
  // Genre en periode staan in de link (?genre=…&period=week), zodat een ranglijst te delen is.
  const [genre, setGenre] = useState<string | undefined>(() => GENRES.find((g) => g === params.get("genre")));
  const [period, setPeriod] = useState<Period>(() => (params.get("period") as Period) in PERIODS ? (params.get("period") as Period) : "all");
  const [copied, setCopied] = useState(false);
  const [since, setSince] = useState(() => (PERIODS[period] ? Date.now() - PERIODS[period] * 86400000 : 0));
  useEffect(() => {
    const u = new URL(window.location.href);
    if (genre) u.searchParams.set("genre", genre); else u.searchParams.delete("genre");
    if (period !== "all") u.searchParams.set("period", period); else u.searchParams.delete("period");
    window.history.replaceState(window.history.state, "", u);
  }, [genre, period]);
  const [sortMakers, setSortMakers] = useState<"score" | "followers" | "views" | "avg">("score");

  useEffect(() => {
    rankedFilms(300).then(async (r) => {
      setFilms(r);
      const handles = [...new Set(r.map((x) => x.v.profiles?.handle).filter(Boolean))] as string[];
      if (!handles.length) return;
      const { data } = (await getSupabase()?.from("follows").select("maker_handle").in("maker_handle", handles).limit(10000)) ?? { data: [] };
      const n: Record<string, number> = {};
      (data ?? []).forEach((f) => (n[f.maker_handle] = (n[f.maker_handle] ?? 0) + 1));
      setFollowers(n);
    });
  }, []);

  const pick = useMemo(() => (films ?? []).filter((r) => (!genre || r.v.theme === genre) && (!since || Date.parse(r.v.created_at) >= since)), [films, genre, since]);
  const shown = useMemo(() => pick.slice(0, 50), [pick]);
  const genres = useMemo(() => GENRES.filter((g) => (films ?? []).some((r) => r.v.theme === g)), [films]);

  const makers = useMemo(() => {
    const m = new Map<string, Ranked[]>();
    pick.forEach((r) => m.set(r.v.user_id, [...(m.get(r.v.user_id) ?? []), r]));
    const list: Maker[] = [...m.entries()].map(([id, rs]) => {
      const ratings = rs.reduce((t, r) => t + r.s.stemmen, 0);
      const handle = rs[0].v.profiles?.handle ?? null;
      const stats: CreatorStats = {
        films: rs.length,
        views: rs.reduce((t, r) => t + r.v.views, 0),
        followers: handle ? followers[handle] ?? 0 : 0,
        likes: rs.reduce((t, r) => t + r.s.likes, 0),
        ratings,
        avg: ratings ? rs.reduce((t, r) => t + r.s.publiek * r.s.stemmen, 0) / ratings : 0,
      };
      return { id, handle, name: makerName(rs[0].v), stats, score: seedreelScore(stats), top: rs[0] };
    });
    const key = { score: (x: Maker) => x.score, followers: (x: Maker) => x.stats.followers, views: (x: Maker) => x.stats.views, avg: (x: Maker) => x.stats.avg }[sortMakers];
    return list.sort((a, b) => key(b) - key(a)).slice(0, 30);
  }, [pick, followers, sortMakers]);

  const chip = (label: string, active: boolean, onClick: () => void) => (
    <button key={label} onClick={onClick}
      className={`rounded-full px-4 py-1.5 text-sm font-semibold ${active ? "bg-white text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
      {label}
    </button>
  );

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-black">Rankings</h1>
        <button onClick={async () => {
          const url = window.location.href;
          const title = `Seedreel rankings${genre ? ` · ${genre}` : ""}`;
          if (navigator.share) await navigator.share({ title, url }).catch(() => {});
          else { await navigator.clipboard.writeText(url).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 1500); }
        }} className="rounded-md bg-neutral-800 px-3 py-1.5 text-sm font-semibold hover:bg-neutral-700" aria-live="polite">
          {copied ? "Link copied" : "↗ Share"}
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {chip("All", !genre, () => setGenre(undefined))}
        {genres.map((g) => chip(g, genre === g, () => setGenre(g)))}
      </div>
      <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Period">
        {([["week", "This week"], ["month", "This month"], ["all", "All time"]] as const).map(([k, l]) =>
          chip(l, period === k, () => { setPeriod(k); setSince(PERIODS[k] ? Date.now() - PERIODS[k] * 86400000 : 0); }))}
      </div>

      <div className="mt-8 grid gap-10 lg:grid-cols-[3fr_2fr]">
        <section>
          <h2 className="text-2xl font-black">Top films</h2>
          {!films && <p className="mt-4 text-neutral-500">Loading…</p>}
          {films && !shown.length && <p className="mt-4 text-neutral-500">No films yet. <Link href="/upload" className="underline">Post the first one</Link>.</p>}
          <ol className="mt-4 space-y-3">
            {shown.map((r, i) => (
              <li key={r.v.id}>
                <Link href={`/v/${r.v.id}`} className="flex items-center gap-4 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                  <span className={`w-8 text-center text-2xl font-black ${i < 3 ? "text-[#F5C542]" : "text-neutral-500"}`}>{i + 1}</span>
                  <div className="aspect-video w-28 shrink-0 overflow-hidden rounded bg-neutral-800">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {still(r) ? <img src={still(r)} alt="" className="h-full w-full object-cover" /> : r.v.video_url ? <video src={`${r.v.video_url}#t=1`} preload="metadata" muted className="h-full w-full object-cover" /> : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{r.v.title}</p>
                    <p className="truncate text-sm text-neutral-400">{makerName(r.v)} · {r.v.theme} · {formatViews(r.v.views)}</p>
                  </div>
                  <div className="text-right text-sm">
                    <p><span className="text-neutral-400">Audience</span> <b>{r.s.stemmen ? `${formatScore(r.s.publiek)}★` : "–"}</b></p>
                    <p><span className="text-neutral-400">Experts</span> <b>{r.s.kenner ? `${formatScore(r.s.kenner)}★` : "–"}</b></p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        </section>

        <aside>
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl font-black">Top creators</h2>
            <select value={sortMakers} onChange={(e) => setSortMakers(e.target.value as typeof sortMakers)} className="rounded bg-neutral-800 px-2 py-1 text-sm">
              <option value="score">Seedreel score</option>
              <option value="followers">Followers</option>
              <option value="views">Views</option>
              <option value="avg">Stars</option>
            </select>
          </div>
          <ol className="mt-4 space-y-3">
            {makers.map((m, i) => (
              <li key={m.id}>
                <Link href={m.handle ? `/@${m.handle}` : `/v/${m.top.v.id}`} className="flex items-center gap-3 rounded-lg bg-neutral-900 p-3 hover:bg-neutral-800">
                  <span className="w-6 text-center text-xl font-black text-neutral-500">{i + 1}</span>
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#C6FF3D] font-bold text-black">{m.name[0]?.toUpperCase()}</div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{m.name}</p>
                    <p className="truncate text-xs text-neutral-400">
                      {levelFor(m.stats).current.name} · {m.stats.films} films · {formatViews(m.stats.views)} · {m.stats.followers} followers{m.stats.ratings ? ` · ${formatScore(m.stats.avg)}★` : ""}
                    </p>
                  </div>
                  <span className="text-right"><b className="text-lg">{m.score}</b><span className="block text-[10px] text-neutral-500">score</span></span>
                </Link>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-xs text-neutral-500">Seedreel score (0-100) = reach, followers, star ratings and engagement. Brands use it to pick creators. <Link href="/brands" className="underline">For brands</Link></p>
        </aside>
      </div>
    </main>
  );
}
