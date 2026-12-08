"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { challengeAdmin, fetchChallenge, type ChallengeResponse } from "@/lib/challenge-client";
import { countdown, deadlineOf, monthLabel, phaseOf, PHASE_LABEL } from "@/lib/challenge";
import { seriesOfUser, type Series } from "@/lib/community";
import { ADMIN_ID } from "@/lib/creators";
import { useNow } from "@/lib/useNow";
import { formatScore } from "@/lib/data";

const monthKey = (d: Date) => `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;

// Beheerder: Episode Challenge opzetten, inzendingen bekijken, veto en winnaar kiezen.
export default function ChallengeAdmin() {
  const now = useNow(1000);
  const [data, setData] = useState<ChallengeResponse | null>(null);
  const [series, setSeries] = useState<Series[]>([]);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [brief, setBrief] = useState<string | null>(null);
  const [form, setForm] = useState({ month: "", series_id: "", title: "", description: "", brief: "", season: "", episode: "" });

  const load = useCallback(async () => {
    const r = await fetchChallenge();
    setData(r);
    setSeries(await seriesOfUser(ADMIN_ID));
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  if (!data || now === null) return null;
  const view = data.view;
  const c = view?.challenge;

  const thisMonth = monthKey(new Date(now));
  const nextMonth = monthKey(new Date(Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth() + 1, 1)));
  const taken = new Set([c?.month, ...data.upcoming.map((u) => u.month)].filter(Boolean) as string[]);
  const tooLate = new Date(now).getUTCDate() >= 19;
  const months = [thisMonth, nextMonth].filter((m) => !taken.has(m) && !(m === thisMonth && tooLate));
  const month = form.month && months.includes(form.month) ? form.month : months[0];

  async function act(key: string, path: string, body: unknown) {
    setBusy(key);
    setErr("");
    const r = await challengeAdmin(path, body);
    setBusy("");
    if (r.error) setErr(String(r.error));
    await load();
    return !r.error;
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    const ok = await act("create", "", {
      month,
      series_id: form.series_id || undefined,
      new_series: form.series_id ? undefined : { title: form.title, description: form.description },
      brief: form.brief,
      season: Number(form.season) || undefined,
      episode: Number(form.episode) || undefined,
    });
    if (ok) setForm({ month: "", series_id: "", title: "", description: "", brief: "", season: "", episode: "" });
  }

  const phase = c ? phaseOf(c, now) : null;
  const deadline = c && phase ? deadlineOf(c, phase) : null;
  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";

  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">🎬 Episode Challenge</h2>
      <p className="text-sm text-neutral-400">
        One open series per month. Weeks 1-3: makers submit an episode. Last week: viewers vote with stars. You can veto entries and pick the winner;
        otherwise #1 wins automatically at the end of the month and becomes the official episode.
      </p>
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}

      {c && phase && (
        <div className="mt-4 rounded-lg bg-neutral-800 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="font-bold">{monthLabel(c.month)} · <Link href={`/challenge?id=${c.id}`} className="underline">{view?.series?.title}</Link> · S{c.season} E{c.episode}</p>
              <p className="text-sm text-neutral-400">
                {PHASE_LABEL[phase]} {deadline ? countdown(Date.parse(deadline) - now) : ""} · winner {c.winner_video_id ? `picked (${c.picked_by})` : "not picked yet"}
              </p>
            </div>
            {view && view.entries.length === 0 && (
              <button onClick={() => act("delete", `/${c.id}`, { action: "delete" })} disabled={!!busy} className="text-xs text-neutral-400 underline">
                Delete challenge
              </button>
            )}
          </div>

          <div className="mt-3">
            {brief === null ? (
              <p className="whitespace-pre-line text-sm">
                {c.brief} <button onClick={() => setBrief(c.brief)} className="ml-1 text-xs text-neutral-400 underline">edit</button>
              </p>
            ) : (
              <div className="space-y-2">
                <textarea className={input} rows={4} maxLength={1500} value={brief} onChange={(e) => setBrief(e.target.value)} />
                <div className="flex gap-2">
                  <button onClick={async () => { if (await act("brief", `/${c.id}`, { action: "brief", brief })) setBrief(null); }}
                    disabled={!!busy} className="rounded bg-white px-3 py-1 text-xs font-bold text-black">Save brief</button>
                  <button onClick={() => setBrief(null)} className="text-xs text-neutral-400 underline">Cancel</button>
                </div>
              </div>
            )}
          </div>

          <p className="mt-4 text-sm font-semibold">Entries ({view?.entries.length ?? 0})</p>
          {!view?.entries.length ? (
            <p className="mt-1 text-sm text-neutral-500">No entries yet.</p>
          ) : (
            <ol className="mt-2 space-y-2">
              {view.entries.map((e, i) => {
                const won = c.winner_video_id === e.video_id;
                return (
                  <li key={e.video_id} className={`flex flex-wrap items-center gap-3 rounded p-2 text-sm ${e.vetoed ? "opacity-50" : ""} ${won ? "bg-amber-500/10" : "bg-neutral-900"}`}>
                    <span className="w-5 font-black text-neutral-500">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <Link href={`/v/${e.video_id}`} className="font-semibold hover:underline">{e.title}</Link>
                      <p className="text-xs text-neutral-400">
                        {e.maker} · {e.votes ? `★ ${formatScore(e.avg)} (${e.votes})` : "no ratings"}{e.expert ? ` · experts ★ ${formatScore(e.expert)}` : ""} · 👍 {e.likes} · {e.views} views · score {e.score.toFixed(2)}
                        {e.vetoed ? " · VETOED" : ""}
                      </p>
                    </div>
                    {won ? (
                      <span className="text-xs font-bold text-amber-300">🏆 Winner</span>
                    ) : (
                      !e.vetoed && (phase === "vote" || phase === "closed") && (
                        <button onClick={() => act(`pick-${e.video_id}`, `/${c.id}`, { action: "pick", video_id: e.video_id })} disabled={!!busy}
                          className="rounded bg-white px-3 py-1 text-xs font-bold text-black disabled:opacity-40">
                          {busy === `pick-${e.video_id}` ? "…" : phase === "vote" ? "Pick as winner (ends voting)" : "Pick as winner"}
                        </button>
                      )
                    )}
                    {!won && (
                      <button onClick={() => act(`veto-${e.video_id}`, `/${c.id}`, { action: e.vetoed ? "unveto" : "veto", video_id: e.video_id })} disabled={!!busy}
                        className="text-xs text-neutral-400 underline">
                        {e.vetoed ? "Undo veto" : "Veto"}
                      </button>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}

      {data.upcoming.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-neutral-300">
          {data.upcoming.map((u) => (
            <li key={u.id} className="flex items-center justify-between gap-2">
              <span>Planned: {monthLabel(u.month)} · {series.find((s) => s.id === u.series_id)?.title ?? "series"}</span>
              <button onClick={() => act(`del-${u.id}`, `/${u.id}`, { action: "delete" })} disabled={!!busy} className="text-xs text-neutral-400 underline">Delete</button>
            </li>
          ))}
        </ul>
      )}

      {months.length > 0 && (
        <form onSubmit={create} className="mt-5 space-y-2 rounded-lg border border-neutral-800 p-4">
          <p className="text-sm font-semibold">New challenge</p>
          <div className="flex flex-wrap gap-2">
            {months.map((m) => (
              <button type="button" key={m} onClick={() => setForm({ ...form, month: m })}
                className={`rounded-full px-3 py-1 text-sm ${month === m ? "bg-white font-bold text-black" : "bg-neutral-800"}`}>
                {monthLabel(m)}
              </button>
            ))}
          </div>
          <select className={input} value={form.series_id} onChange={(e) => setForm({ ...form, series_id: e.target.value })}>
            <option value="">+ New series</option>
            {series.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
          </select>
          {!form.series_id && (
            <>
              <input className={input} maxLength={80} placeholder="Series title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <textarea className={input} rows={2} maxLength={500} placeholder="Series premise (what is the series about?)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </>
          )}
          <textarea className={input} rows={4} maxLength={1500} required minLength={10}
            placeholder="Episode brief: what must happen in this episode? (e.g. where it starts, what's at stake, how it should end)"
            value={form.brief} onChange={(e) => setForm({ ...form, brief: e.target.value })} />
          <div className="flex gap-2">
            <input className={input} type="number" min={1} max={99} placeholder="Season (1)" value={form.season} onChange={(e) => setForm({ ...form, season: e.target.value })} />
            <input className={input} type="number" min={1} max={999} placeholder="Episode (auto)" value={form.episode} onChange={(e) => setForm({ ...form, episode: e.target.value })} />
          </div>
          <p className="text-xs text-neutral-500">Tip: add the fixed characters on the series page first, so every maker uses the same cast.</p>
          <button disabled={!!busy} className="rounded bg-rose-600 px-5 py-2 text-sm font-bold disabled:opacity-50">
            {busy === "create" ? "Creating…" : `Start challenge for ${monthLabel(month)}`}
          </button>
        </form>
      )}
    </section>
  );
}
