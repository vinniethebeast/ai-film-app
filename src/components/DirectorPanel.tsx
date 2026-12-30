"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { studioApi } from "@/lib/studio-client";
import { CHAT_PRICE, ENGINES, PORTRAIT_PRICE, STILL_PRICE, STYLES, styleOf } from "@/lib/models";
import { useUser } from "@/lib/supabase/useUser";
import { priceMult } from "@/lib/pricing";
import { clock, directorPrice, EPISODE_MIN_SECONDS, TEASERS_ON } from "@/lib/episodes";

export type Kind = "film" | "teaser" | "episode";
const LENGTHS: Record<Kind, number[]> = { film: [2, 3, 4, 5, 6, 7, 8, 10, 12], teaser: [6, 8, 10, 12], episode: [30, 34, 38, 40] };
const DEFAULT: Record<Kind, number> = { film: 5, teaser: 8, episode: 40 };

type Q = { q: string; options: string[] };
export type SceneEdit = { scene: number; image_prompt?: string; prompt?: string; seconds?: number };
type Msg = { role: "user" | "assistant"; content: string; changes?: SceneEdit[]; add?: Plan["scenes"]; idea?: string; applied?: boolean };
export type Plan = {
  title: string;
  logline: string;
  characters: { name: string; look: string; voice: string; voice_id?: string }[];
  look_line?: string;
  scenes: { image_prompt: string; prompt: string; seconds: number }[];
  music_prompt: string;
};

const money = (n: number) => `$${n.toFixed(2)}`;

// Regie-assistent: idee → vragen → plan (personages + scènes) dat de maker kan aanpassen voor er iets betaald wordt.
export default function DirectorPanel({
  draftId, style, seriesId, castNames, onApply, onEdit, onCast, startOpen, episodic,
}: {
  draftId: string;
  style?: string;
  seriesId: string | null;
  castNames: string[];
  onApply: (p: Plan) => void;
  onEdit: (changes: SceneEdit[], add: Plan["scenes"]) => void; // chat-wijzigingen in de scènes van de editor
  onCast: () => void;
  startOpen: boolean;
  episodic?: boolean; // deel van een serie: kies teaser of volle aflevering
}) {
  const { user } = useUser();
  const usd = (n: number) => money(n * priceMult(user?.id));
  const [open, setOpen] = useState(startOpen);
  const [chat, setChat] = useState<Msg[]>([]);
  const [say, setSay] = useState("");
  const chatEnd = useRef<HTMLDivElement>(null);
  useEffect(() => chatEnd.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }), [chat]);
  // Idee uit de snelstart op /studio (eenmalig).
  const [idea, setIdea] = useState(() => {
    if (typeof window === "undefined") return "";
    const v = sessionStorage.getItem("sr_idea") ?? "";
    sessionStorage.removeItem("sr_idea");
    return v;
  });
  const [qs, setQs] = useState<Q[] | null>(null);
  const [answers, setAnswers] = useState<string[]>([]);
  const [kind, setKind] = useState<Kind>(episodic ? "teaser" : "film");
  const [scenes, setScenes] = useState(DEFAULT[episodic ? "teaser" : "film"]);
  const engine = STYLES[styleOf(style)].engine;
  const per = Math.max(...ENGINES[engine].durations.filter((d) => d <= 8));
  const estimate = (n: number) => n * per * ENGINES[engine].perSec + n * STILL_PRICE;
  const [plan, setPlan] = useState<Plan | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [added, setAdded] = useState<string[]>([]);

  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";

  async function questions() {
    setBusy("q"); setErr("");
    const r = await studioApi<{ questions: Q[] }>(`/${draftId}/director`, "POST", { step: "questions", idea, style, kind }, 90_000);
    setBusy(null);
    if (r.error) return setErr(r.error);
    setQs(r.data!.questions);
    setAnswers(r.data!.questions.map(() => ""));
  }

  async function write() {
    setBusy("p"); setErr("");
    const r = await studioApi<{ plan: Plan }>(`/${draftId}/director`, "POST", {
      step: "plan", idea, style, scenes, kind,
      answers: (qs ?? []).map((q, i) => ({ q: q.q, a: answers[i] })),
    }, 300_000);
    setBusy(null);
    if (r.error) return setErr(r.error);
    setPlan(r.data!.plan);
  }

  // Chat met de regisseur. Met een plan (nog niet gebruikt) past de chat het plan aan; anders de scènes in de editor.
  async function send(text = say) {
    const msg = text.trim();
    if (!msg) return;
    const next: Msg[] = [...chat, { role: "user", content: msg }];
    setChat(next); setSay(""); setBusy("chat"); setErr("");
    const r = await studioApi<{ reply: string; changes: SceneEdit[]; add: Plan["scenes"]; idea?: string }>(`/${draftId}/director`, "POST", {
      step: "chat", idea, style, kind, plan: plan ?? undefined,
      messages: next.map((m) => ({ role: m.role, content: m.content })),
    }, 70_000);
    setBusy(null);
    if (r.error) { setChat(chat); setSay(msg); return setErr(r.error); }
    const { reply = "", idea: newIdea } = r.data!;
    const changes = r.data!.changes ?? [];
    const add = r.data!.add ?? [];
    let applied = false;
    if (plan && (changes.length || add.length)) {
      setPlan({
        ...plan,
        scenes: [...plan.scenes.map((s, i) => {
          const c = changes.find((x) => x.scene === i + 1);
          return c ? { ...s, ...(c.image_prompt ? { image_prompt: c.image_prompt } : {}), ...(c.prompt ? { prompt: c.prompt } : {}), ...(c.seconds ? { seconds: c.seconds } : {}) } : s;
        }), ...add],
      });
      applied = true;
    }
    setChat([...next, { role: "assistant", content: reply, changes, add, idea: newIdea, applied }]);
  }

  function applyChat(i: number) {
    const m = chat[i];
    onEdit(m.changes ?? [], m.add ?? []);
    setChat(chat.map((x, j) => (j === i ? { ...x, applied: true } : x)));
  }

  async function addCharacter(c: Plan["characters"][number]) {
    setBusy(`c-${c.name}`); setErr("");
    const { data } = await getSupabase()!.auth.getSession();
    const r = await fetch("/api/characters", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ series_id: seriesId ?? undefined, draft_id: draftId, name: c.name, look: c.look, voice: c.voice }),
    });
    const j = await r.json().catch(() => ({ error: "Something went wrong." }));
    setBusy(null);
    if (!r.ok) return setErr(j.error);
    setAdded([...added, c.name]);
    onCast();
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} className="w-full rounded-xl border border-rose-500/40 bg-rose-600/10 p-4 text-left hover:bg-rose-600/20">
        <span className="font-bold">✨ Director assistant 💬</span>
        <span className="ml-2 text-sm text-neutral-300">{startOpen ? "Tell your idea in plain words; the assistant asks questions and writes every scene." : "Chat with your director: ask for advice or tell it what to change."}</span>
      </button>
    );

  return (
    <section className="rounded-xl border border-rose-500/40 bg-rose-600/5 p-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold">✨ Director assistant</h2>
        <button onClick={() => setOpen(false)} className="text-sm text-neutral-400">Hide</button>
      </div>

      {episodic && (
        <div className="mt-3 flex flex-wrap gap-2 text-sm">
          {(["teaser", "episode"] as const).map((k) => (
            <button key={k} onClick={() => { setKind(k); setScenes(DEFAULT[k]); }}
              className={`rounded-full px-3 py-1 ${kind === k ? "bg-white font-bold text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
              {k === "teaser" ? (TEASERS_ON ? "Teaser (~1 min) · viewers vote" : "Short episode (~1 min)") : `Full episode (${clock(EPISODE_MIN_SECONDS)}+)`}
            </button>
          ))}
        </div>
      )}
      <p className="mt-3 text-sm text-neutral-300">1. What {kind === "film" ? "film" : kind === "teaser" && !TEASERS_ON ? "episode" : kind} do you want to make? Write it like you’d tell a friend.</p>
      <textarea className={`${input} mt-2 min-h-20 max-h-80 [field-sizing:content]`} rows={3} maxLength={2000} value={idea} onChange={(e) => setIdea(e.target.value)}
        placeholder="E.g. an astronaut wakes up on an abandoned space station and realises someone else is on board" />
      {!qs && (
        <button onClick={questions} disabled={busy !== null || idea.trim().length < 10}
          className="mt-2 rounded bg-rose-600 px-4 py-2 text-sm font-bold disabled:opacity-40">
          {busy === "q" ? "Thinking…" : `Continue (${usd(directorPrice(5) / 2)})`}
        </button>
      )}

      {qs && (
        <div className="mt-5 space-y-4">
          <p className="text-sm text-neutral-300">2. A few questions to make your film better. Tap an answer or type your own.</p>
          {qs.map((q, i) => (
            <div key={i}>
              <p className="text-sm font-semibold">{q.q}</p>
              <div className="mt-1 flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <button key={o} onClick={() => setAnswers(answers.map((a, j) => (j === i ? o : a)))}
                    className={`rounded-full px-3 py-1 text-xs ${answers[i] === o ? "bg-white font-bold text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>{o}</button>
                ))}
              </div>
              <input className={`${input} mt-2`} value={answers[i] ?? ""} maxLength={300} placeholder="Or type your own answer"
                onChange={(e) => setAnswers(answers.map((a, j) => (j === i ? e.target.value : a)))} />
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-sm text-neutral-300">Length
              <select value={scenes} onChange={(e) => setScenes(Number(e.target.value))} className="ml-2 rounded bg-neutral-800 px-2 py-1">
                {LENGTHS[kind].map((n) => <option key={n} value={n}>{n} scenes · ~{clock(n * per)}</option>)}
              </select>
            </label>
            <button onClick={write} disabled={busy !== null} className="rounded bg-rose-600 px-4 py-2 text-sm font-bold disabled:opacity-40">
              {busy === "p" ? `Writing… (${scenes > 12 ? "2-4 min" : "±30 sec"})` : `${plan ? "Rewrite" : `Write my ${kind}`} (${usd(directorPrice(scenes))})`}
            </button>
            <span className="text-xs text-neutral-500">Making it later costs about {usd(estimate(scenes))} (images + {ENGINES[engine].label.split(" ·")[0]}).</span>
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
              <p className="text-sm font-semibold">Characters</p>
              <ul className="mt-2 space-y-2">
                {plan.characters.map((c) => {
                  const has = castNames.includes(c.name) || added.includes(c.name);
                  return (
                    <li key={c.name} className="rounded bg-neutral-800 p-3 text-sm">
                      <div className="flex items-center justify-between gap-2">
                        <b>{c.name}</b>
                        {(has ? (
                          <span className="text-xs text-emerald-400">✓ in your cast</span>
                        ) : (
                          <button onClick={() => addCharacter(c)} disabled={busy !== null} className="rounded bg-white px-3 py-1 text-xs font-bold text-black disabled:opacity-40">
                            {busy === `c-${c.name}` ? "Making portrait…" : `Add with portrait (${usd(PORTRAIT_PRICE)})`}
                          </button>
                        ))}
                      </div>
                      <p className="mt-1 text-neutral-300">{c.look}</p>
                      {c.voice && <p className="text-xs text-neutral-400">Voice: {c.voice}</p>}
                    </li>
                  );
                })}
              </ul>
              <p className="mt-1 text-xs text-neutral-500">With a portrait the face stays the same in every scene.</p>
            </div>
          )}

          <p className="mt-4 text-sm font-semibold">{plan.scenes.length} scenes · {plan.scenes.reduce((t, s) => t + s.seconds, 0)} sec</p>
          <ol className="mt-2 space-y-2 text-sm">
            {plan.scenes.map((s, i) => (
              <li key={i} className="rounded bg-neutral-800 p-3">
                <p className="text-xs font-bold text-neutral-400">Scene {i + 1} · {s.seconds} sec</p>
                <p className="mt-1"><span className="text-neutral-400">Image:</span> {s.image_prompt}</p>
                <p className="mt-1"><span className="text-neutral-400">Action:</span> {s.prompt}</p>
              </li>
            ))}
          </ol>
          <button onClick={() => { onApply(plan); setOpen(false); }} className="mt-4 w-full rounded bg-white py-2 font-bold text-black">
            Use this plan (you can still change everything)
          </button>
          <p className="mt-1 text-center text-xs text-neutral-500">This fills in your scenes and music. Nothing is generated or paid yet.</p>
        </div>
      )}

      <div className="mt-6 rounded-lg border border-neutral-800 bg-neutral-950/60 p-3">
        <p className="text-sm font-semibold">💬 Chat with your director</p>
        <p className="text-xs text-neutral-500">Ask anything or say what to change, e.g. “make the ending scarier” or “scene 3 is too busy”. It follows the pro rules for great AI films. About {usd(CHAT_PRICE)} per message.</p>
        {chat.length > 0 && (
          <div className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
            {chat.map((m, i) => (
              <div key={i} className={m.role === "user" ? "ml-8 rounded-lg bg-rose-600/20 p-2 text-sm" : "mr-8 rounded-lg bg-neutral-800 p-2 text-sm"}>
                <p className="whitespace-pre-line">{m.content}</p>
                {m.role === "assistant" && ((m.changes?.length ?? 0) > 0 || (m.add?.length ?? 0) > 0) && (
                  <div className="mt-2 text-xs">
                    <p className="text-neutral-400">
                      {[m.changes?.length ? `Changes scene ${m.changes.map((c) => c.scene).join(", ")}` : "", m.add?.length ? `adds ${m.add.length} scene${m.add.length > 1 ? "s" : ""}` : ""].filter(Boolean).join(" · ")}
                    </p>
                    {m.applied ? <p className="mt-1 text-emerald-400">✓ Done{plan ? " (plan updated)" : ""}</p> : (
                      <button onClick={() => applyChat(i)} className="mt-1 rounded bg-white px-3 py-1 font-bold text-black">Apply to my scenes</button>
                    )}
                  </div>
                )}
                {m.role === "assistant" && m.idea && (
                  idea === m.idea ? <p className="mt-2 text-xs text-emerald-400">✓ Idea filled in above</p> : (
                    <button onClick={() => setIdea(m.idea!)} className="mt-2 rounded bg-white px-3 py-1 text-xs font-bold text-black">Use this as my idea</button>
                  )
                )}
              </div>
            ))}
            {busy === "chat" && <p className="mr-8 rounded-lg bg-neutral-800 p-2 text-sm text-neutral-400">Thinking…</p>}
            <div ref={chatEnd} />
          </div>
        )}
        <div className="mt-2 flex gap-2">
          <input className={input} value={say} maxLength={1500} placeholder={plan || !startOpen ? "E.g. make scene 2 calmer and add a twist at the end" : "E.g. I want a horror story but I don’t know where to start"}
            onChange={(e) => setSay(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !busy) send(); }} />
          <button onClick={() => send()} disabled={busy !== null || !say.trim()} className="rounded bg-rose-600 px-4 text-sm font-bold disabled:opacity-40">Send</button>
        </div>
        {chat.length === 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {(plan || !startOpen
              ? ["How can this film get better?", "Make the opening more gripping", "Is my ending a good cliffhanger?"]
              : ["Help me find a good idea", "What works well in AI films?"]).map((t) => (
              <button key={t} onClick={() => send(t)} disabled={busy !== null} className="rounded-full bg-neutral-800 px-3 py-1 text-xs hover:bg-neutral-700 disabled:opacity-40">{t}</button>
            ))}
          </div>
        )}
      </div>
      {err && <p className="mt-3 text-sm text-rose-400">{err}</p>}
    </section>
  );
}
