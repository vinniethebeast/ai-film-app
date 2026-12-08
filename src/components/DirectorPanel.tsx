"use client";

import { useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { studioApi } from "@/lib/studio-client";
import { DIRECTOR_PRICE } from "@/lib/models";

type Q = { q: string; options: string[] };
export type Plan = {
  title: string;
  logline: string;
  characters: { name: string; look: string; voice: string }[];
  scenes: { image_prompt: string; prompt: string; seconds: number }[];
  music_prompt: string;
};

const usd = (n: number) => `$${n.toFixed(2)}`;

// Regie-assistent: idee → vragen → plan (personages + scènes) dat de maker kan aanpassen voor er iets betaald wordt.
export default function DirectorPanel({
  draftId, style, seriesId, castNames, onApply, onCast, startOpen,
}: {
  draftId: string;
  style?: string;
  seriesId: string | null;
  castNames: string[];
  onApply: (p: Plan) => void;
  onCast: () => void;
  startOpen: boolean;
}) {
  const [open, setOpen] = useState(startOpen);
  const [idea, setIdea] = useState("");
  const [qs, setQs] = useState<Q[] | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [scenes, setScenes] = useState(5);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [added, setAdded] = useState<string[]>([]);

  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";

  async function questions() {
    setBusy("q"); setErr("");
    const r = await studioApi<{ questions: Q[] }>(`/${draftId}/director`, "POST", { step: "questions", idea, style });
    setBusy(null);
    if (r.error) return setErr(r.error);
    setQs(r.data!.questions);
    setAnswers(r.data!.questions.map(() => ""));
  }

  async function write() {
    setBusy("p"); setErr("");
    const r = await studioApi<{ plan: Plan }>(`/${draftId}/director`, "POST", {
      step: "plan", idea, style, scenes,
      answers: (qs ?? []).map((q, i) => ({ q: q.q, a: answers[i] })),
    });
    setBusy(null);
    if (r.error) return setErr(r.error);
    setPlan(r.data!.plan);
  }

  async function addCharacter(c: Plan["characters"][number]) {
    if (!seriesId) return;
    setBusy(`c-${c.name}`); setErr("");
    const { data } = await getSupabase()!.auth.getSession();
    const r = await fetch("/api/characters", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ series_id: seriesId, name: c.name, look: c.look, voice: c.voice }),
    });
    const j = await r.json().catch(() => ({ error: "Er ging iets mis." }));
    setBusy(null);
    if (!r.ok) return setErr(j.error);
    setAdded([...added, c.name]);
    onCast();
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="w-full rounded-xl border border-rose-500/40 bg-rose-600/10 p-4 text-left hover:bg-rose-600/20">
        <span className="font-bold">✨ Regie-assistent</span>
        <span className="ml-2 text-sm text-neutral-300">Vertel je idee in gewone taal, de assistent stelt vragen en schrijft alle scènes.</span>
      </button>
    );

  return (
    <section className="rounded-xl border border-rose-500/40 bg-rose-600/5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">✨ Regie-assistent</h2>
        <button onClick={() => setOpen(false)} className="text-sm text-neutral-400">Verberg</button>
      </div>

      <p className="mt-3 text-sm text-neutral-300">1. Wat voor film wil je maken? Schrijf het zoals je het aan een vriend vertelt.</p>
      <textarea className={`${input} mt-2`} rows={3} maxLength={2000} value={idea} onChange={(e) => setIdea(e.target.value)}
        placeholder="Bijv: een astronaut wordt wakker op een verlaten ruimtestation en merkt dat er iemand anders aan boord is" />
      {!qs && (
        <button onClick={questions} disabled={busy !== null || idea.trim().length < 10}
          className="mt-2 rounded bg-rose-600 px-4 py-2 text-sm font-bold disabled:opacity-40">
          {busy === "q" ? "Denkt na…" : `Verder (${usd(DIRECTOR_PRICE / 2)})`}
        </button>
      )}

      {qs && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-neutral-300">2. Een paar vragen om je film beter te maken. Tik een antwoord of typ je eigen.</p>
          {qs.map((q, i) => (
            <div key={i}>
              <p className="text-sm font-semibold">{q.q}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <button key={o} onClick={() => setAnswers(answers.map((a, j) => (j === i ? o : a)))}
                    className={`rounded-full px-3 py-1 text-xs ${answers[i] === o ? "bg-white font-bold text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>{o}</button>
                ))}
              </div>
              <input className={`${input} mt-2`} value={answers[i] ?? ""} maxLength={300} placeholder="Of typ je eigen antwoord"
                onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm text-neutral-300">Aantal scènes
              <select value={scenes} onChange={(e) => setScenes(Number(e.target.value))} className="ml-2 rounded bg-neutral-800 px-2 py-1">
                {[2, 3, 4, 5, 6, 7, 8].map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </label>
            <button onClick={write} disabled={busy !== null} className="rounded bg-rose-600 px-4 py-2 text-sm font-bold disabled:opacity-40">
              {busy === "p" ? "Schrijft je film… (±30 sec)" : `${plan ? "Opnieuw schrijven" : "Schrijf mijn film"} (${usd(DIRECTOR_PRICE)})`}
            </button>
          </div>
        </div>
      )}

      {plan && (
        <div className="mt-6 rounded-lg bg-neutral-900 p-4">
          <p className="text-xs uppercase tracking-widest text-rose-400">3. Plan</p>
          <p className="mt-1 text-xl font-black">{plan.title}</p>
          <p className="text-sm text-neutral-300">{plan.logline}</p>

          {plan.characters.length > 0 && (
            <div className="mt-4">
              <p className="text-sm font-semibold">Personages</p>
              <ul className="mt-2 space-y-2">
                {plan.characters.map((c) => {
                  const has = castNames.includes(c.name) || added.includes(c.name);
                  return (
                    <li key={c.name} className="rounded bg-neutral-800 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <b>{c.name}</b>
                        {seriesId && (has ? (
                          <span className="text-xs text-emerald-400">✓ in je cast</span>
                        ) : (
                          <button onClick={() => addCharacter(c)} disabled={busy !== null} className="rounded bg-white px-3 py-1 text-xs font-bold text-black disabled:opacity-40">
                            {busy === `c-${c.name}` ? "Portret maken…" : "Voeg toe met portret ($0.15)"}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-neutral-300">{c.look}</p>
                      {c.voice && <p className="text-xs text-neutral-400">Stem: {c.voice}</p>}
                    </li>
                  );
                })}
              </ul>
              {seriesId && <p className="mt-1 text-xs text-neutral-500">Met een portret blijft het gezicht in elke scène hetzelfde.</p>}
            </div>
          )}

          <p className="mt-4 text-sm font-semibold">{plan.scenes.length} scènes · {plan.scenes.reduce((t, s) => t + s.seconds, 0)} sec</p>
          <ol className="mt-2 space-y-2 text-sm">
            {plan.scenes.map((s, i) => (
              <li key={i} className="rounded bg-neutral-800 p-3">
                <p className="text-xs font-bold text-neutral-400">Scène {i + 1} · {s.seconds} sec</p>
                <p className="mt-1"><span className="text-neutral-400">Beeld:</span> {s.image_prompt}</p>
                <p className="mt-1"><span className="text-neutral-400">Actie:</span> {s.prompt}</p>
              </li>
            ))}
          </ol>
          <button onClick={() => { onApply(plan); setOpen(false); }} className="mt-4 w-full rounded bg-white py-2 font-bold text-black">
            Gebruik dit plan (je kunt alles nog aanpassen)
          </button>
          <p className="mt-1 text-center text-xs text-neutral-500">Dit vult je scènes en muziek in. Er wordt nog niets gemaakt of betaald.</p>
        </div>
      )}
      {err && <p className="mt-3 text-sm text-rose-400">{err}</p>}
    </section>
  );
}
