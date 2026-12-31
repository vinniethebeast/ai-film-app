"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getSupabase } from "@/lib/supabase/client";
import { AWARD_LABEL, prettyPeriod, type Award, type AwardKind, MAIN_AWARD } from "@/lib/awards";

type Film = { video_id: string; title: string; maker: string; score: number; votes: number; avg: number; expert: number; views: number; wonThisWeek?: boolean };
type Ser = { series_id: string; title: string; maker: string; score: number; votes: number; n: number };
type Data = { periods: Record<AwardKind, string>; day: Film[]; week: Film[]; month: Film[]; series_month: Ser[]; current: Award[] };

async function api(method: string, body?: unknown) {
  const { data } = await getSupabase()!.auth.getSession();
  const r = await fetch("/api/awards/candidates", {
    method,
    headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  });
  return r.json().catch(() => ({ error: "Something went wrong." }));
}

// Beheerder kiest de winnaars met één klik. Niet gekozen = automatisch #1 (dagelijks om 01:05).
export default function AwardPicker() {
  const [d, setD] = useState<Data | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    const j = await api("GET");
    if (j.error) setErr(j.error);
    else setD(j);
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function pick(kind: AwardKind, id: string) {
    setBusy(id);
    const j = await api("POST", kind === "series_month" ? { kind, series_id: id } : { kind, video_id: id });
    setBusy("");
    if (j.error) setErr(j.error);
    load();
  }

  if (!d) return err ? <p className="mt-8 text-sm text-rose-400">{err}</p> : null;
  const winner = (k: AwardKind) => d.current.find((a) => a.kind === k && a.period === d.periods[k]);

  const block = (k: AwardKind, rows: { id: string; title: string; sub: string; warn?: boolean; href: string }[]) => {
    const w = winner(k);
    return (
      <div key={k} className="rounded-lg bg-neutral-800 p-4">
        <p className="font-bold">{AWARD_LABEL[k].icon} {AWARD_LABEL[k].label} <span className="text-sm font-normal text-neutral-400">· {prettyPeriod(d.periods[k])}</span></p>
        {rows.length === 0 ? <p className="mt-2 text-sm text-neutral-500">No rated candidates yet.</p> : (
          <ol className="mt-2 space-y-2">
            {rows.map((r, i) => {
              const won = w && (w.video_id === r.id || w.series_id === r.id);
              return (
                <li key={r.id} className="flex items-center gap-3 text-sm">
                  <span className="w-5 font-black text-neutral-500">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link href={r.href} className="font-semibold hover:underline">{r.title}</Link>
                    <p className="text-xs text-neutral-400">{r.sub}{r.warn ? " · already won this week" : ""}</p>
                  </div>
                  {won ? <span className="text-xs font-bold text-amber-300">✓ Winner</span> : (
                    <button onClick={() => pick(k, r.id)} disabled={!!busy} className="rounded bg-white px-3 py-1 text-xs font-bold text-black disabled:opacity-40">
                      {busy === r.id ? "…" : "Pick"}
                    </button>
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </div>
    );
  };
  const film = (f: Film) => ({ id: f.video_id, title: f.title, href: `/v/${f.video_id}`, warn: f.wonThisWeek,
    sub: `${f.maker} · ★ ${f.avg.toFixed(1)} (${f.votes})${f.expert ? ` · experts ★ ${f.expert.toFixed(1)}` : ""} · ${f.views} views` });

  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">Awards: pick the winners</h2>
      <p className="text-sm text-neutral-400">Top 3 per award. If you don’t pick, #1 wins automatically every night.</p>
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        {MAIN_AWARD === "day" && block("day", d.day.map(film))}
        {block("week", d.week.map(film))}
        {block("month", d.month.map(film))}
        {block("series_month", d.series_month.map((s) => ({ id: s.series_id, title: s.title, href: `/serie/${s.series_id}`, sub: `${s.maker} · ${s.n} episodes · ${s.votes} ratings` })))}
      </div>
    </section>
  );
}
