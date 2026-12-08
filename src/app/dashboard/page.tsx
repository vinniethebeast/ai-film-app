"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { myVideos, seriesOfUser, createSeries, type CommunityVideo, type Series } from "@/lib/community";
import SeriesAssign from "@/components/SeriesAssign";
import ProfileLink from "@/components/ProfileLink";
import { creatorStats, type VideoStats } from "@/lib/stats";
import { deepreelScore, levelFor, levels, milestones, type CreatorStats } from "@/lib/levels";
import { formatScore } from "@/lib/data";

const nl = (n: number) => n.toLocaleString("nl-NL");

export default function Dashboard() {
  const { user, loading } = useUser();
  const [handle, setHandle] = useState<string | null | undefined>(undefined);
  const [films, setFilms] = useState<CommunityVideo[]>([]);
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
        <h1 className="text-3xl font-black">Makersdashboard</h1>
        <p className="mt-4"><Link href="/login" className="text-rose-400 underline">Log in</Link> om je statistieken te zien.</p>
      </main>
    );
  if (!stats) return <main className="p-10 text-center text-neutral-400">Laden…</main>;

  const { current, next } = levelFor(stats);
  const score = deepreelScore(stats);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 md:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-widest text-neutral-400">Makersdashboard</p>
          <h1 className="text-3xl font-black">Niveau: <span className="text-rose-400">{current.name}</span></h1>
        </div>
        <Link href="/maak" className="rounded bg-rose-600 px-5 py-2 font-bold hover:bg-rose-500">+ Nieuwe film</Link>
      </div>

      {!handle && handle !== undefined && (
        <p className="mt-4 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200">
          Kies eerst een gebruikersnaam in <Link href="/profiel" className="underline">je profiel</Link>, dan kunnen kijkers je volgen.
        </p>
      )}

      {handle && (
        <div className="mt-4">
          <ProfileLink handle={handle} stats />
        </div>
      )}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-5">
        <Tile label="Weergaven" value={nl(stats.views)} />
        <Tile label="Volgers" value={nl(stats.followers)} />
        <Tile label="Duimpjes" value={nl(stats.likes)} />
        <Tile label="Gem. sterren" value={stats.ratings ? `★ ${formatScore(stats.avg)}` : "–"} sub={`${nl(stats.ratings)} beoordelingen`} />
        <Tile label="Deepreel-score" value={`${score}/100`} highlight />
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section className="rounded-lg bg-neutral-900 p-5">
          <h2 className="text-lg font-bold">{next ? `Op weg naar ${next.name}` : "Hoogste niveau bereikt!"}</h2>
          {next && (
            <div className="mt-4 space-y-3">
              <Bar label="Films" have={stats.films} need={next.need.films} />
              <Bar label="Volgers" have={stats.followers} need={next.need.followers} />
              <Bar label="Weergaven" have={stats.views} need={next.need.views} />
              {next.need.avg > 0 && <Bar label="Gem. sterren (min. 5 beoordelingen)" have={stats.ratings >= 5 ? stats.avg : 0} need={next.need.avg} decimals />}
            </div>
          )}
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            {levels.map((l) => (
              <span key={l.name} className={`rounded-full px-3 py-1 ${l.name === current.name ? "bg-rose-600 font-bold" : "bg-neutral-800 text-neutral-400"}`}>{l.name}</span>
            ))}
          </div>
        </section>

        <section className="rounded-lg bg-neutral-900 p-5">
          <h2 className="text-lg font-bold">Mijlpalen</h2>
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
        <h2 className="text-lg font-bold">Zo zien adverteerders jou</h2>
        <p className="mt-1 text-sm text-neutral-400">
          Merken kiezen straks makers voor productplaatsing op basis van bereik, volgers, waardering en betrokkenheid. Je Deepreel-score ({score}/100) vat dat samen.
        </p>
      </section>

      <section className="mt-6 rounded-lg bg-neutral-900 p-5">
        <h2 className="text-lg font-bold">Mijn series</h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {series.map((se) => (
            <Link key={se.id} href={`/serie/${se.id}`} className="rounded-full bg-neutral-800 px-4 py-1.5 text-sm hover:bg-neutral-700">
              {se.title} ({films.filter((f) => f.series_id === se.id).length})
            </Link>
          ))}
          <div className="flex gap-2">
            <input value={newSerie} onChange={(e) => setNewSerie(e.target.value)} maxLength={80} placeholder="Nieuwe serie…" className="rounded bg-neutral-800 px-3 py-1.5 text-sm" />
            <button onClick={addSerie} className="rounded bg-white px-3 text-sm font-bold text-black">+</button>
          </div>
        </div>
        <p className="mt-2 text-xs text-neutral-500">Zet hieronder per film in welke serie en welk seizoen hij hoort.</p>
      </section>

      <section className="mt-6">
        <h2 className="text-lg font-bold">Mijn films</h2>
        {films.length === 0 ? (
          <p className="mt-2 text-neutral-400">Nog geen films. <Link href="/maak" className="underline">Maak je eerste film</Link>.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-neutral-400">
                <tr><th className="py-2">Film</th><th>Datum</th><th className="text-right">Weergaven</th><th className="text-right">👍</th><th className="text-right">Sterren</th><th className="text-right">Beoordelingen</th><th className="pl-4">Serie / seizoen</th></tr>
              </thead>
              <tbody>
                {films.map((v) => (
                  <tr key={v.id} className="border-t border-neutral-800">
                    <td className="py-2"><Link href={`/v/${v.id}`} className="hover:underline">{v.title}</Link></td>
                    <td>{new Date(v.created_at).toLocaleDateString("nl-NL")}</td>
                    <td className="text-right">{nl(v.views)}</td>
                    <td className="text-right">{nl(per[v.id]?.likes ?? 0)}</td>
                    <td className="text-right">{per[v.id]?.stemmen ? `★ ${formatScore(per[v.id].publiek)}` : "–"}</td>
                    <td className="text-right">{nl(per[v.id]?.stemmen ?? 0)}</td>
                    <td className="pl-4"><SeriesAssign video={v} series={series} all={films} onMoved={() => setTick((t) => t + 1)} /></td>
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
