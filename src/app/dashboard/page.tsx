"use client";

import Link from "next/link";
import { SITE_URL } from "@/lib/site";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { myVideos, seriesOfUser, createSeries, type CommunityVideo, type Series } from "@/lib/community";
import SeriesAssign from "@/components/SeriesAssign";
import { canCreate } from "@/lib/creators";
import ProfileLink from "@/components/ProfileLink";
import { creatorStats, type VideoStats } from "@/lib/stats";
import { seedreelScore, levelFor, levels, milestones, type CreatorStats } from "@/lib/levels";
import { formatScore } from "@/lib/data";

const nl = (n: number) => n.toLocaleString("en-US");

export default function Dashboard() {
  const { user, loading } = useUser();
  const [handle, setHandle] = useState<string | null | undefined>(undefined);
  const [films, setFilms] = useState<CommunityVideo[]>([]);
  const [sortBy, setSortBy] = useState<"date" | "views" | "likes" | "stars" | "reviews">("date");
  const [stats, setStats] = useState<CreatorStats | null>(null);
  const [per, setPer] = useState<Record<string, VideoStats>>({});
  const [series, setSeries] = useState<Series[]>([]);
  const [newSerie, setNewSerie] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await getSupabase()!.from("profiles").select("handle").eq("id", user.id).single();
      const h = (data?.handle as string | null) ?? null;
      setHandle(h);
      const all = (await myVideos(user.id)).filter((v) => v.status === "klaar");
      setFilms(all);
      const r = await creatorStats(all, h);
      setStats(r.stats);
      setPer(r.per);
      setSeries(await seriesOfUser(user.id));
    })();
  }, [user, tick]);

  async function addSerie() {
    if (!newSerie.trim()) return;
    await createSeries(newSerie.trim());
    setNewSerie("");
    setTick((t) => t + 1);
  }

  if (loading) return null;
  if (!user)
    return (
      <main className="mx-auto max-w-lg px-4 pt-16">
        <h1 className="text-3xl font-black">Creator dashboard</h1>
        <p className="mt-4"><Link href="/login" className="text-rose-400 underline">Log in</Link> to see your stats.</p>
      </main>
    );
  if (!stats) return <main className="p-10 text-center text-neutral-400">Loading…</main>;

  const { current, next } = levelFor(stats);
  const score = seedreelScore(stats);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-widest text-neutral-400">Creator dashboard</p>
          <h1 className="text-3xl font-black">Level: <span className="text-rose-400">{current.name}</span></h1>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Link href="/studio" className="rounded-md bg-[#C6FF3D] px-5 py-2 font-black text-black hover:bg-white">Create a video</Link>
          <span className="text-xs text-neutral-400">
            <Link href="/upload" className="underline hover:text-white">or post a video</Link> · <Link href="/maak" className="underline hover:text-white">quick generator</Link>
          </span>
        </div>
      </div>

      {!handle && handle !== undefined && (
        <p className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          First pick a username in <Link href="/profiel" className="underline">your profile</Link>, so viewers can follow you.
        </p>
      )}

      {handle && (
        <div className="mt-4">
          <ProfileLink handle={handle} stats />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Views" value={nl(stats.views)} />
        <Tile label="Followers" value={nl(stats.followers)} />
        <Tile label="Thumbs up" value={nl(stats.likes)} />
        <Tile label="Avg. stars" value={stats.ratings ? `★ ${formatScore(stats.avg)}` : "–"} sub={`${nl(stats.ratings)} reviews`} />
        <Tile label="Seedreel score" value={`${score}/100`} highlight />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg bg-neutral-900 p-5">
          <h2 className="text-lg font-bold">{next ? `On the way to ${next.name}` : "Highest level reached!"}</h2>
          {next && (
            <div className="mt-4 space-y-3">
              <Bar label="Films" have={stats.films} need={next.need.films} />
              <Bar label="Followers" have={stats.followers} need={next.need.followers} />
              <Bar label="Views" have={stats.views} need={next.need.views} />
              {next.need.avg > 0 && <Bar label="Avg. stars (min. 5 reviews)" have={stats.ratings >= 5 ? stats.avg : 0} need={next.need.avg} decimals />}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            {levels.map((l) => (
              <span key={l.name} className={`rounded-full px-3 py-1 ${l.name === current.name ? "bg-rose-600 font-bold" : "bg-neutral-800 text-neutral-400"}`}>{l.name}</span>
            ))}
          </div>
        </section>

        <section className="rounded-lg bg-neutral-900 p-5">
          <h2 className="text-lg font-bold">Milestones</h2>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {milestones.map((m) => {
              const done = m.done(stats);
              return (
                <div key={m.label} className={`rounded-lg p-3 text-center text-xs ${done ? "bg-rose-600/20 text-rose-100" : "bg-neutral-800 text-neutral-500 grayscale"}`}>
                  <div className="text-2xl">{m.icon}</div>
                  <p className="mt-1">{m.label}</p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      <section className="mt-6 rounded-lg border border-neutral-800 p-5">
        <h2 className="text-lg font-bold">How advertisers see you</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Brands will soon pick makers for product placement based on reach, followers, ratings and engagement. Your Seedreel score ({score}/100) sums that up.
        </p>
      </section>

      <section className="mt-6 rounded-lg bg-neutral-900 p-5">
        <h2 className="text-lg font-bold">My series</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {series.map((se) => (
            <Link key={se.id} href={`/serie/${se.id}`} className="rounded-full bg-neutral-800 px-4 py-1.5 text-sm hover:bg-neutral-700">
              {se.title} ({films.filter((f) => f.series_id === se.id).length})
            </Link>
          ))}
          <div className="flex gap-2">
            <input value={newSerie} onChange={(e) => setNewSerie(e.target.value)} maxLength={80} placeholder="New series…" className="rounded bg-neutral-800 px-3 py-1.5 text-sm" />
            <button onClick={addSerie} aria-label="Add series" className="rounded bg-white px-3 text-sm font-bold text-black">+</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-neutral-500">Below, set the series and season for each film.</p>
      </section>

      <section className="mt-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold">My films</h2>
          {films.length > 0 && (
            <button onClick={() => {
              // Statistieken als CSV (Excel/Sheets), bv. om aan een merk te sturen.
              const q = (x: string | number) => `"${String(x).replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`; // geen Excel-formules uit titels
              const rows = [["Film", "Date", "Views", "Likes", "Stars", "Reviews", "Link"],
                ...films.map((v) => [v.title, v.created_at.slice(0, 10), v.views, per[v.id]?.likes ?? 0,
                  per[v.id]?.stemmen ? per[v.id].publiek.toFixed(2) : "", per[v.id]?.stemmen ?? 0, `${SITE_URL}/v/${v.id}`])];
              const blob = new Blob([rows.map((r) => r.map(q).join(",")).join("\n")], { type: "text/csv" });
              const a = document.createElement("a");
              a.href = URL.createObjectURL(blob);
              a.download = "seedreel-stats.csv";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 1000);
            }} className="rounded bg-neutral-800 px-3 py-1.5 text-xs font-semibold hover:bg-neutral-700">⬇ Export CSV</button>
          )}
        </div>
        {films.length === 0 ? (
          <p className="mt-2 text-neutral-400">No films yet. <Link href="/studio" className="underline">Create your first video</Link> or <Link href="/upload" className="underline">post one you already made</Link>.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-neutral-400">
                <tr>
                  <th className="py-2">Film</th>
                  {([["date", "Date", ""], ["views", "Views", "text-right"], ["likes", "👍", "text-right"], ["stars", "Stars", "text-right"], ["reviews", "Reviews", "text-right"]] as const).map(([k, l, c]) => (
                    <th key={k} className={c} aria-sort={sortBy === k ? "descending" : undefined}>
                      <button onClick={() => setSortBy(k)} className={`hover:text-white ${sortBy === k ? "text-white" : ""}`}>{l}{sortBy === k ? " ↓" : ""}</button>
                    </th>
                  ))}
                  <th className="pl-4">Series / season</th>
                </tr>
              </thead>
              <tbody>
                {[...films].sort((a, b) => {
                  const k = (v: typeof a) => sortBy === "date" ? Date.parse(v.created_at) : sortBy === "views" ? v.views : sortBy === "likes" ? per[v.id]?.likes ?? 0
                    : sortBy === "stars" ? per[v.id]?.publiek ?? 0 : per[v.id]?.stemmen ?? 0;
                  return k(b) - k(a);
                }).map((v) => (
                  <tr key={v.id} className="border-t border-neutral-800">
                    <td className="py-2">
                      <Link href={`/v/${v.id}`} className="hover:underline">{v.title}</Link>
                      {canCreate(v.user_id) && <Link href={`/studio/${v.id}`} className="ml-2 text-xs text-neutral-400 underline hover:text-white">Edit</Link>}
                    </td>
                    <td>{new Date(v.created_at).toLocaleDateString("en-US")}</td>
                    <td className="text-right">{nl(v.views)}</td>
                    <td className="text-right">{nl(per[v.id]?.likes ?? 0)}</td>
                    <td className="text-right">{per[v.id]?.stemmen ? `★ ${formatScore(per[v.id].publiek)}` : "–"}</td>
                    <td className="text-right">{nl(per[v.id]?.stemmen ?? 0)}</td>
                    <td className="pl-4">{v.challenge_id ? <Link href={`/challenge?id=${v.challenge_id}`} className="text-xs text-amber-300 underline">Episode Challenge</Link> : <SeriesAssign video={v} series={series} all={films} onMoved={() => setTick((t) => t + 1)} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function Tile({ label, value, sub, highlight }: { label: string; value: string; sub?: string; highlight?: boolean }) {
  return (
    <div className={`rounded-lg p-4 ${highlight ? "bg-rose-600" : "bg-neutral-900"}`}>
      <p className={`text-xs uppercase tracking-wider ${highlight ? "text-rose-100" : "text-neutral-400"}`}>{label}</p>
      <p className="mt-1 text-2xl font-black">{value}</p>
      {sub && <p className="text-xs text-neutral-500">{sub}</p>}
    </div>
  );
}

function Bar({ label, have, need, decimals }: { label: string; have: number; need: number; decimals?: boolean }) {
  const pct = need ? Math.min(100, (have / need) * 100) : 100;
  const f = (n: number) => (decimals ? formatScore(n) : nl(n));
  return (
    <div>
      <div className="flex justify-between text-sm">
        <span>{label}</span>
        <span className="text-neutral-400">{f(Math.min(have, need))} / {f(need)}</span>
      </div>
      <div className="mt-1 h-2 rounded-full bg-neutral-800">
        <div className="h-2 rounded-full bg-rose-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
