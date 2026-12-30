"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { MARGIN, priceMult } from "@/lib/pricing";
import { studioApi, studioUpload, type Draft, type StudioScene } from "@/lib/studio-client";
import { renderStillMotion } from "@/lib/stillmotion";
import { ENGINES, engineOf, fitDuration, LIPSYNC_PER_SEC, MUSIC_PRICE, STILL_PRICE, STYLES, styleOf, VOICES, voiceOf, type Engine, type FilmStyle } from "@/lib/models";
import { dialogueOf } from "@/lib/dialogue";
import DirectorPanel, { type Plan, type SceneEdit } from "@/components/DirectorPanel";
import CharacterManager from "@/components/CharacterManager";
import TermsGate from "@/components/TermsGate";
import EpisodePlayer from "@/components/EpisodePlayer";
import SceneImporter from "@/components/SceneImporter";
import type { Character } from "@/lib/community";
import { clock, EPISODE_MIN_SECONDS, MAX_STUDIO_SCENES, TEASERS_ON } from "@/lib/episodes";
import { themes } from "@/lib/data";

const usd = (n: number) => `$${n.toFixed(2)}`;
const newScene = (): StudioScene => ({ id: Math.random().toString(36).slice(2, 10), image_prompt: "", prompt: "", seconds: 6, engine: "h3", stills: [], status: "leeg" });

export default function StudioEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useUser();
  // Prijs voor de maker: AI-kosten plus marge (eigenaar betaalt kostprijs).
  const pr = (n: number) => usd(n * priceMult(user?.id));
  const [d, setD] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // welke knop bezig is
  const [nImg, setNImg] = useState(4); // beeldvarianten per keer (zoals Midjourney): 4 of 1
  const [cast, setCast] = useState<Character[]>([]);
  const [saved, setSaved] = useState(true);
  const [castKey, setCastKey] = useState(0);
  const [batch, setBatch] = useState<{ label: string; done: number; total: number } | null>(null);
  const [ask, setAsk] = useState<string | null>(null); // welke bevestiging open staat
  const [undo, setUndo] = useState<{ scene: StudioScene; idx: number } | null>(null); // laatst verwijderde scène
  const stop = useRef(false);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // replace = alles van de server overnemen (na scènes toevoegen); anders lokale tekst behouden.
  const load = useCallback(async (replace = false) => {
    const r = await studioApi<Draft>(`/${id}`);
    if (r.error) return setError(r.error);
    setD((prev) => {
      if (!prev || replace) return r.data!;
      // Behoud lokale tekst-wijzigingen, neem gegenereerde resultaten over
      const byId = new Map(r.data!.scenes.map((s) => [s.id, s]));
      return {
        ...r.data!,
        title: prev.title,
        studio: { ...r.data!.studio, music_prompt: prev.studio.music_prompt, look: prev.studio.look, style: prev.studio.style, format: prev.studio.format, look_line: prev.studio.look_line ?? r.data!.studio.look_line, voices: { ...(r.data!.studio.voices ?? {}), ...(prev.studio.voices ?? {}) }, storyboard_ok: prev.studio.storyboard_ok ?? r.data!.studio.storyboard_ok, props: prev.studio.props ?? r.data!.studio.props },
        scenes: prev.scenes.map((s) => {
          const srv = byId.get(s.id);
          return srv ? { ...srv, image_prompt: s.image_prompt, prompt: s.prompt, seconds: s.seconds, engine: s.engine } : s;
        }),
      };
    });
  }, [id]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (user) load();
  }, [user, load]);

  // Volg lopende animaties
  const anyBusy = d?.scenes.some((s) => s.status === "bezig");
  useEffect(() => {
    if (!anyBusy) return;
    const t = setInterval(() => load(), 6000);
    return () => clearInterval(t);
  }, [anyBusy, load]);

  // Nog niet opgeslagen (typen < 1 s geleden): niet zomaar het tabblad sluiten.
  useEffect(() => {
    if (saved) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saved]);

  // Automatisch opslaan van teksten
  function update(next: Draft) {
    setD(next);
    setSaved(false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      const r = await studioApi(`/${id}`, "PATCH", { title: next.title, theme: next.theme, scenes: next.scenes, studio: next.studio });
      if (r.error) {
        setError(r.error);
        load(true);
      }
      setSaved(true);
    }, 800);
  }
  async function flush() {
    if (!d) return;
    clearTimeout(saveTimer.current);
    const r = await studioApi(`/${id}`, "PATCH", { title: d.title, theme: d.theme, scenes: d.scenes, studio: d.studio });
    if (r.error) setError(r.error);
    setSaved(true);
  }
  // Ctrl/Cmd+S: direct opslaan in plaats van de browser "pagina opslaan".
  const flushRef = useRef(flush);
  useEffect(() => {
    flushRef.current = flush;
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        flushRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  function delScene(sc: StudioScene, idx: number) {
    if (!d) return;
    update({ ...d, scenes: d.scenes.filter((s) => s.id !== sc.id) });
    setUndo({ scene: sc, idx });
  }
  useEffect(() => {
    if (!undo) return;
    const t = setTimeout(() => setUndo(null), 10000);
    return () => clearTimeout(t);
  }, [undo]);
  const setScene = (sid: string, patch: Partial<StudioScene>) =>
    d && update({ ...d, scenes: d.scenes.map((s) => (s.id === sid ? { ...s, ...patch } : s)) });

  function applyPlan(p: Plan) {
    if (!d) return;
    const has = (txt: string, n: string) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(txt);
    // Personages zonder vaste cast-plek: uiterlijk/stem direct in de prompts zetten.
    const inCast = new Set(cast.map((c) => c.name.toLowerCase()));
    const loose = d.series_id ? [] : p.characters.filter((c) => !inCast.has(c.name.toLowerCase()));
    const inline = (txt: string, kind: "look" | "voice") =>
      [txt, ...loose.filter((c) => has(txt, c.name) && c[kind]).map((c) => `${c.name}: ${c[kind]}.`)].join(" ");
    const fresh = p.scenes.map((s) => ({ ...newScene(), engine: STYLES[styleOf(d.studio.style)].engine, image_prompt: inline(s.image_prompt, "look"), prompt: inline(s.prompt, "voice"), seconds: s.seconds }));
    const empty = d.scenes.every((s) => !s.stills.length && s.status === "leeg");
    update({ ...d, title: p.title || d.title, studio: { ...d.studio, music_prompt: p.music_prompt || d.studio.music_prompt, look_line: d.studio.look_line || p.look_line || undefined, voices: { ...Object.fromEntries(p.characters.filter((c) => c.voice_id).map((c) => [c.name, c.voice_id!])), ...(d.studio.voices ?? {}) }, storyboard_ok: false }, scenes: (empty ? fresh : [...d.scenes, ...fresh]).slice(0, MAX_STUDIO_SCENES) });
  }

  // Wijzigingen uit de chat met de regisseur: scènes (1 = eerste) aanpassen en/of nieuwe scènes erachter.
  function editScenes(changes: SceneEdit[], add: Plan["scenes"]) {
    if (!d) return;
    const scenes = d.scenes.map((s, i) => {
      const c = changes.find((x) => x.scene === i + 1);
      if (!c) return s;
      return { ...s, ...(c.image_prompt ? { image_prompt: c.image_prompt } : {}), ...(c.prompt ? { prompt: c.prompt } : {}), ...(c.seconds ? { seconds: fitDuration(engineOf(s.engine), c.seconds) } : {}) };
    });
    const engine = STYLES[styleOf(d.studio.style)].engine;
    const fresh = add.map((a) => ({ ...newScene(), engine, image_prompt: a.image_prompt, prompt: a.prompt, seconds: fitDuration(engine, a.seconds) }));
    update({ ...d, scenes: [...scenes, ...fresh].slice(0, MAX_STUDIO_SCENES) });
  }

  // Meerdere scènes achter elkaar maken (beelden of animaties), met stopknop.
  async function runBatch(label: string, list: StudioScene[], call: (s: StudioScene) => Promise<{ error?: string }>) {
    stop.current = false;
    setAsk(null);
    setError("");
    await flush();
    setBatch({ label, done: 0, total: list.length });
    for (let i = 0; i < list.length && !stop.current; i++) {
      const r = await call(list[i]);
      if (r.error) {
        setError(r.error);
        break;
      }
      setBatch({ label, done: i + 1, total: list.length });
      await load();
    }
    setBatch(null);
    await load();
  }

  async function run(key: string, fn: () => Promise<{ error?: string }>) {
    setBusy(key);
    setError("");
    await flush();
    const r = await fn();
    if (r.error) setError(r.error);
    await load();
    setBusy(null);
  }

  if (loading || (!d && !error)) return <main className="p-10 text-center text-neutral-400">Loading…</main>;
  if (!d) return <main className="p-10 text-center text-rose-400">{error}</main>;

  const ready = d.scenes.filter((s) => s.status === "klaar" && s.url);
  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";
  const published = d.status === "klaar";
  const locked = busy !== null || batch !== null;
  const madeSec = ready.reduce((t, s) => t + s.seconds, 0);
  const plannedSec = d.scenes.reduce((t, s) => t + s.seconds, 0);
  const episodic = Boolean(d.series_id);
  const fullEpisode = madeSec >= EPISODE_MIN_SECONDS;
  // Wat kost het nog om tot een volle aflevering te komen (geplande scènes + extra scènes), per model.
  const finishCost = (en: Engine) => {
    const E = ENGINES[en];
    const per = Math.max(...E.durations.filter((x) => x <= 8));
    const todo = d.scenes.filter((s) => s.status === "leeg" || s.status === "mislukt");
    const missing = Math.max(0, EPISODE_MIN_SECONDS - plannedSec);
    return todo.reduce((t, s) => t + s.seconds * E.perSec + (s.stills.length ? 0 : STILL_PRICE), 0)
      + missing * E.perSec + Math.ceil(missing / per) * STILL_PRICE;
  };
  const needImages = d.scenes.filter((s) => s.image_prompt.trim().length >= 10 && !s.stills.length && s.status !== "bezig");
  const needAnim = d.scenes.filter((s) => s.still && s.prompt.trim().length >= 5 && !/^slow zoom/i.test(s.prompt.trim()) && (s.status === "leeg" || s.status === "mislukt"));
  const withStill = d.scenes.filter((s) => s.still || s.status === "klaar").length;
  const boardReady = d.scenes.length > 0 && withStill === d.scenes.length;
  const speakers = Array.from(new Set([...cast.map((c) => c.name), ...Object.keys(d.studio.voices ?? {}), ...d.scenes.map((s) => dialogueOf(s.prompt)?.name).filter(Boolean) as string[]])).slice(0, 8);
  const animCost = needAnim.reduce((t, s) => t + s.seconds * ENGINES[engineOf(s.engine)].perSec, 0);
  const lastReady = published && ready.length === 1 ? ready[0].id : null;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 md:px-8">
      <TermsGate />
      {undo && (
        <div role="status" className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg bg-neutral-800 px-4 py-2 text-sm shadow-lg">
          Scene deleted
          <button className="font-bold text-[#C6FF3D]" onClick={() => {
            if (d && d.scenes.length < MAX_STUDIO_SCENES) {
              const s = [...d.scenes];
              s.splice(Math.min(undo.idx, s.length), 0, undo.scene);
              update({ ...d, scenes: s });
            }
            setUndo(null);
          }}>Undo</button>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1">
          <Link href="/studio" className="text-sm text-neutral-400 hover:underline">← Studio</Link>
          <input
            value={d.title}
            onChange={(e) => update({ ...d, title: e.target.value })}
            className="mt-1 w-full bg-transparent text-3xl font-black outline-none"
          />
          <label className="mt-1 inline-flex items-center gap-2 text-sm text-neutral-400">
            Genre
            <select value={d.theme} onChange={(e) => update({ ...d, theme: e.target.value })} className="rounded bg-neutral-800 px-2 py-1 text-neutral-100">
              {(themes.includes(d.theme) ? themes : [d.theme, ...themes]).map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
        </div>
        <div className="text-right text-sm">
          <p className="text-neutral-400">Spent on this project</p>
          <p className="text-xl font-bold">{usd(d.cost_usd)}</p>
          {d.budget && <p className="text-xs text-neutral-400">Today {usd(d.budget.left)} of {usd(d.budget.limit)} left</p>}
          <p className="text-xs text-neutral-500" title={priceMult(user?.id) === 1 ? `Owner: cost price. Makers pay AI cost + ${Math.round(MARGIN * 100)}%.` : `AI cost + ${Math.round(MARGIN * 100)}% studio fee`}>
            {priceMult(user?.id) === 1 ? "Cost price (owner)" : `Prices incl. ${Math.round(MARGIN * 100)}% studio fee`}
          </p>
          <p className="text-xs text-neutral-500">{saved ? "Saved" : "Saving…"}</p>
        </div>
      </div>

      {published && (
        <p className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-200">
          ✓ Published. You’re editing the live film: deleting, adding or reordering scenes changes it right away. New scenes show up once they’re animated.{" "}
          <Link href={`/v/${id}`} className="underline">View film</Link>
        </p>
      )}

      {error && <p className="mt-4 rounded bg-rose-600/20 p-3 text-sm text-rose-200">{error}</p>}

      {episodic && (
        <section className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-bold">Episode {d.episode ?? ""} length</p>
            <p className="tabular-nums text-sm"><b>{clock(madeSec)}</b> made · {clock(plannedSec)} planned · {clock(EPISODE_MIN_SECONDS)} needed</p>
          </div>
          <div className="relative mt-2 h-2.5 overflow-hidden rounded-full bg-neutral-800">
            <div className="absolute inset-y-0 left-0 bg-neutral-600" style={{ width: `${Math.min(100, (plannedSec / EPISODE_MIN_SECONDS) * 100)}%` }} />
            <div className={`absolute inset-y-0 left-0 ${fullEpisode ? "bg-emerald-500" : "bg-rose-500"}`} style={{ width: `${Math.min(100, (madeSec / EPISODE_MIN_SECONDS) * 100)}%` }} />
          </div>
          <p className="mt-2 text-sm text-neutral-300">
            {fullEpisode
              ? "✓ Long enough for a full episode."
              : TEASERS_ON
                ? `Under ${clock(EPISODE_MIN_SECONDS)} this is a teaser for episode ${d.episode ?? ""}: viewers vote on whether it gets made. Add scenes (or scenes from your other films) to make it a full episode.`
                : `You can publish it as episode ${d.episode ?? ""} now. For a full episode aim for ${clock(EPISODE_MIN_SECONDS)}+: add scenes (or scenes from your other films).`}
          </p>
          {!fullEpisode && (
            <p className="mt-1 text-xs text-neutral-400">
              To reach {clock(EPISODE_MIN_SECONDS)}: about {pr(finishCost("h3"))} with MiniMax H3 or {pr(finishCost("kling4"))} with Kling 4.0, images included.
              {d.budget ? ` Your daily budget is ${usd(d.budget.limit)}.` : ""}
            </p>
          )}
        </section>
      )}

      {d.challenge && (
        <div className="mt-6 rounded-xl border border-amber-400/40 bg-amber-500/10 p-4">
          <p className="text-xs font-bold uppercase tracking-widest text-amber-400">🎬 Episode Challenge entry</p>
          <p className="mt-1 font-bold">{d.challenge.series_title} · Season {d.challenge.season}, Episode {d.challenge.episode}</p>
          <p className="mt-2 whitespace-pre-line text-sm text-neutral-200">{d.challenge.brief}</p>
          <p className="mt-2 text-xs text-neutral-400">
            Use the fixed cast below. Submissions close {new Date(d.challenge.submit_until).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.{" "}
            <Link href={`/challenge?id=${d.challenge.id}`} className="underline">View the challenge</Link>
          </p>
        </div>
      )}

      <div className="mt-6">
        <p className="text-sm font-semibold text-neutral-300">Style</p>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          {(Object.keys(STYLES) as FilmStyle[]).map((k) => (
            <button key={k}
              onClick={() => update({ ...d, studio: { ...d.studio, style: k, look: k === "realistic" || k === "noir" ? "film" : "schoon" }, scenes: d.scenes.map((s) => ({ ...s, engine: STYLES[k].engine, seconds: fitDuration(STYLES[k].engine, s.seconds) })) })}
              className={`rounded-full px-3 py-1 ${styleOf(d.studio.style) === k ? "bg-white font-bold text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
              {STYLES[k].label}
            </button>
          ))}
        </div>
        <p className="mt-4 text-sm font-semibold text-neutral-300">Format</p>
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          {(["16:9", "9:16"] as const).map((f) => (
            <button key={f} onClick={() => update({ ...d, studio: { ...d.studio, format: f } })}
              className={`rounded-full px-3 py-1 ${(d.studio.format ?? "16:9") === f ? "bg-white font-bold text-black" : "bg-neutral-800 hover:bg-neutral-700"}`}>
              {f === "16:9" ? "Wide 16:9" : "Vertical 9:16 (TikTok, Reels, Shorts)"}
            </button>
          ))}
        </div>
        <p className="mt-1 text-xs text-neutral-500">Applies to new images; the video takes the shape of its image.</p>
      </div>

      <div className="mt-6">
        <DirectorPanel draftId={id} style={d.studio.style} seriesId={d.series_id} castNames={cast.map((c) => c.name)} episodic={episodic || Boolean(d.challenge)}
          onApply={applyPlan} onEdit={editScenes} onCast={async () => { await load(); setCastKey((k) => k + 1); }}
          startOpen={d.scenes.every((s) => !s.image_prompt.trim() && !s.prompt.trim())} />
      </div>

      {(d.series_id || !d.challenge) && (
        <div className="mt-6">
          <CharacterManager key={castKey} seriesId={d.series_id} draftId={id} filmCast={d.studio.cast} editable onChange={setCast} onSpent={() => load()} />
        </div>
      )}
      {!d.series_id && d.challenge && (
        <div className="mt-6">
          <CharacterManager seriesId={d.challenge.series_id} editable={false} onChange={setCast} />
        </div>
      )}

      {/* Seriebijbel: vaste look en vaste stemmen (erft van eerdere afleveringen) */}
      <section className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
        <h2 className="font-bold">Look & voices{d.series_id ? " of this series" : ""}</h2>
        <p className="text-xs text-neutral-500">The look line is added to every image, so all shots feel like one film. Each character keeps one fixed voice.{d.series_id ? " New episodes take these over." : ""}</p>
        <input className={`${input} mt-2`} maxLength={300} value={d.studio.look_line ?? ""}
          onChange={(e) => update({ ...d, studio: { ...d.studio, look_line: e.target.value } })}
          placeholder="E.g. shot on ARRI Alexa, anamorphic 40mm, desaturated teal and sodium-orange grade, hard top light, haze, fine film grain" />
        {speakers.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-3">
            {speakers.map((n) => (
              <label key={n} className="flex items-center gap-2 rounded bg-neutral-800 px-3 py-1.5 text-sm">
                <b>{n}</b>
                <select value={voiceOf(d.studio.voices?.[n])} onChange={(e) => update({ ...d, studio: { ...d.studio, voices: { ...(d.studio.voices ?? {}), [n]: e.target.value } } })}
                  className="rounded bg-neutral-900 px-2 py-1 text-sm">
                  {VOICES.map((v) => <option key={v.id} value={v.id}>{v.label}</option>)}
                </select>
              </label>
            ))}
          </div>
        )}
      </section>

      <div className="mt-8 space-y-6">
        {d.scenes.map((sc, idx) => (
          <section key={sc.id} id={`scene-${sc.id}`} className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Scene {idx + 1}</h2>
              <div className="flex items-center gap-2 text-sm">
                <button disabled={idx === 0} onClick={() => { const s = [...d.scenes]; [s[idx - 1], s[idx]] = [s[idx], s[idx - 1]]; update({ ...d, scenes: s }); }} className="px-2 disabled:opacity-30" title="Move up" aria-label="Move scene up">↑</button>
                <button disabled={idx === d.scenes.length - 1} onClick={() => { const s = [...d.scenes]; [s[idx + 1], s[idx]] = [s[idx], s[idx + 1]]; update({ ...d, scenes: s }); }} className="px-2 disabled:opacity-30" title="Move down" aria-label="Move scene down">↓</button>
                {d.scenes.length < MAX_STUDIO_SCENES && (
                  <button onClick={() => { const s = [...d.scenes]; s.splice(idx + 1, 0, { ...newScene(), image_prompt: sc.image_prompt, prompt: sc.prompt, seconds: sc.seconds, engine: sc.engine }); update({ ...d, scenes: s }); }}
                    className="px-2 text-neutral-400 hover:text-white" title="Duplicate scene (same text, new images), e.g. for another angle" aria-label="Duplicate scene">⧉</button>
                )}
                {d.scenes.length > 1 && sc.id !== lastReady && (
                  ask === `del-${sc.id}` ? (
                    <span className="flex items-center gap-2 rounded bg-rose-600/15 px-2 py-0.5 text-xs">
                      Delete this scene{sc.url ? " and its clip" : ""}?
                      <button onClick={() => { setAsk(null); delScene(sc, idx); }} className="font-bold text-rose-300">Delete</button>
                      <button onClick={() => setAsk(null)} className="text-neutral-400">Cancel</button>
                    </span>
                  ) : (
                    <button onClick={() => (sc.url || sc.stills.length ? setAsk(`del-${sc.id}`) : delScene(sc, idx))}
                      className="px-2 text-neutral-400 hover:text-rose-400" title="Delete scene" aria-label="Delete scene">✕</button>
                  )
                )}
              </div>
            </div>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {/* Stap 1: beeld */}
              <div>
                <p className="mb-1 text-sm font-semibold"><span className="text-rose-400">1</span> Image: what do you see?</p>
                <textarea
                  className={`${input} min-h-24 max-h-96 [field-sizing:content]`}
                  rows={4}
                  maxLength={1500}
                  value={sc.image_prompt}
                  onChange={(e) => setScene(sc.id, { image_prompt: e.target.value })}
                  placeholder={`One moment, like a photo. E.g. ${cast[0]?.name ?? "Mara"} kneels in a dark corridor, red alarm light on her face, holding a flashlight, looking at a door.`}
                />
                <button
                  disabled={locked || sc.image_prompt.trim().length < 10}
                  onClick={() => run(`still-${sc.id}`, () => studioApi(`/${id}/still`, "POST", { scene_id: sc.id, image_prompt: sc.image_prompt, n: nImg }))}
                  className="mt-2 rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40"
                >
                  {busy === `still-${sc.id}` ? (nImg > 1 ? `Making ${nImg} images…` : "Making image…") : `${sc.stills.length ? (nImg > 1 ? `${nImg} more images` : "Another image") : nImg > 1 ? `Make ${nImg} images` : "Make image"} (${pr(nImg * STILL_PRICE)})`}
                </button>
                <button type="button" onClick={() => setNImg(nImg > 1 ? 1 : 4)} className="ml-2 mt-2 text-xs text-neutral-400 underline hover:text-white">
                  {nImg > 1 ? "or just 1" : "or 4 to choose from"}
                </button>
                <label className="ml-2 mt-2 inline-block cursor-pointer rounded bg-neutral-800 px-3 py-1.5 text-sm hover:bg-neutral-700"
                  title="Free: use an image or clip you made elsewhere, e.g. with free generations in the fal playground (max 4 MB).">
                  {busy === `up-${sc.id}` ? "Uploading…" : "Upload image or clip"}
                  <input type="file" accept="image/jpeg,image/png,image/webp,video/mp4,video/webm,video/quicktime" className="hidden" disabled={locked}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      run(`up-${sc.id}`, async () => {
                        let secs = sc.seconds;
                        if (file.type.startsWith("video/")) {
                          secs = await new Promise<number>((res) => {
                            const v = document.createElement("video");
                            v.preload = "metadata";
                            v.onloadedmetadata = () => { res(Math.round(v.duration) || sc.seconds); URL.revokeObjectURL(v.src); };
                            v.onerror = () => res(sc.seconds);
                            v.src = URL.createObjectURL(file);
                          });
                        }
                        const f = new FormData();
                        f.append("file", file);
                        f.append("scene_id", sc.id);
                        f.append("seconds", String(secs));
                        return studioUpload(`/${id}/upload`, f);
                      });
                    }} />
                </label>
                {sc.stills.length > 0 && (
                  <div className={`mt-3 grid gap-2 ${d.studio.format === "9:16" ? "grid-cols-4" : "grid-cols-2"}`}>
                    {sc.stills.map((u, k) => (
                      <button key={u} onClick={() => setScene(sc.id, { still: u })} className={`relative overflow-hidden rounded ring-2 ${sc.still === u ? "ring-[#C6FF3D]" : "ring-transparent hover:ring-neutral-500"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img loading="lazy" decoding="async" src={u} alt="" className={`w-full object-cover ${d.studio.format === "9:16" ? "aspect-[9/16]" : "aspect-video"}`} />
                        <span className={`absolute left-1 top-1 rounded px-1.5 text-xs font-bold ${sc.still === u ? "bg-[#C6FF3D] text-black" : "bg-black/70 text-white"}`}>{sc.still === u ? "✓ picked" : k + 1}</span>
                      </button>
                    ))}
                  </div>
                )}
                {sc.stills.length > 0 && <p className="mt-1 text-xs text-neutral-500">Click the best image. Not right? Change the text and make new ones.</p>}
                {sc.still && (
                  <PropForm
                    props={d.studio.props ?? []}
                    image={sc.still}
                    disabled={locked}
                    onChange={(props) => update({ ...d, studio: { ...d.studio, props } })}
                  />
                )}
              </div>

              {/* Stap 2: beweging */}
              <div>
                <p className="mb-1 text-sm font-semibold"><span className="text-rose-400">2</span> Motion, dialogue and sound</p>
                <textarea
                  className={`${input} min-h-24 max-h-96 [field-sizing:content]`}
                  rows={4}
                  maxLength={1500}
                  value={sc.prompt}
                  onChange={(e) => setScene(sc.id, { prompt: e.target.value })}
                  placeholder={`One action. E.g. She slowly stands up and turns toward the door. ${cast[0]?.name ?? "Mara"} whispers: "Someone's here." Sound: distant footsteps, humming lights.`}
                />
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <select value={engineOf(sc.engine)} onChange={(e) => { const en = e.target.value as Engine; setScene(sc.id, { engine: en, seconds: fitDuration(en, sc.seconds) }); }} className="rounded bg-neutral-800 px-2 py-1.5 text-sm">
                    {(Object.keys(ENGINES) as Engine[]).map((k) => <option key={k} value={k}>{ENGINES[k].label}</option>)}
                  </select>
                  <select value={sc.seconds} onChange={(e) => setScene(sc.id, { seconds: Number(e.target.value) })} className="rounded bg-neutral-800 px-2 py-1.5 text-sm">
                    {ENGINES[engineOf(sc.engine)].durations.map((s) => <option key={s} value={s}>{s} sec</option>)}
                  </select>
                  <button
                    disabled={locked || !sc.still || sc.prompt.trim().length < 5 || sc.status === "bezig"}
                    onClick={() => run(`anim-${sc.id}`, () => studioApi(`/${id}/animate`, "POST", { scene_id: sc.id, still: sc.still, prompt: sc.prompt, seconds: sc.seconds, engine: engineOf(sc.engine) }))}
                    className="rounded bg-rose-600 px-4 py-1.5 text-sm font-bold disabled:opacity-40"
                  >
                    {sc.status === "klaar" ? "Animate again" : "Animate"} ({pr(sc.seconds * ENGINES[engineOf(sc.engine)].perSec)})
                  </button>
                  <button
                    disabled={locked || !sc.still || sc.status === "bezig"}
                    onClick={() => run(`zoom-${sc.id}`, async () => {
                      try {
                        const secs = 5;
                        const blob = await renderStillMotion(sc.still!, secs, d.studio.format === "9:16");
                        const f = new FormData();
                        f.append("file", blob, "zoom");
                        f.append("scene_id", sc.id);
                        f.append("seconds", String(secs));
                        return await studioUpload(`/${id}/still-motion`, f);
                      } catch {
                        return { error: "Making the zoom failed. Try again." };
                      }
                    })}
                    title="Free: the image with a slow camera zoom. Great for landscapes, establishing shots and quiet moments."
                    className="rounded bg-neutral-700 px-4 py-1.5 text-sm font-bold disabled:opacity-40"
                  >
                    {busy === `zoom-${sc.id}` ? "Making zoom…" : "Slow zoom (free)"}
                  </button>
                </div>
                {(() => {
                  const dl = dialogueOf(sc.prompt);
                  if (!dl || !sc.still) return null;
                  return (
                    <div className="mt-2 flex flex-wrap items-center gap-2 rounded bg-neutral-800/60 p-2 text-sm">
                      <span className="text-neutral-400">{dl.name}&apos;s fixed voice:</span>
                      {!dl.offscreen && (
                        <button disabled={locked || sc.status === "bezig"} className="rounded bg-rose-600 px-3 py-1 font-bold disabled:opacity-40"
                          title="Speaks the line with the character's fixed voice and makes the face on this image talk. Best for close-ups."
                          onClick={() => run(`lip-${sc.id}`, () => studioApi(`/${id}/voice`, "POST", { scene_id: sc.id, mode: "lipsync", prompt: sc.prompt }))}>
                          {busy === `lip-${sc.id}` ? "Recording…" : `Lip sync (±${pr(5 * LIPSYNC_PER_SEC + 0.01)})`}
                        </button>
                      )}
                      <button disabled={locked || sc.status === "bezig"} className="rounded bg-neutral-700 px-3 py-1 font-bold disabled:opacity-40"
                        title="The line as a voice from off screen, under a free slow zoom. No lip sync needed."
                        onClick={() => run(`vo-${sc.id}`, async () => {
                          const v = await studioApi<{ audio_url: string; seconds: number }>(`/${id}/voice`, "POST", { scene_id: sc.id, mode: "voiceover", prompt: sc.prompt });
                          if (v.error) return v;
                          try {
                            const secs = Math.min(15, Math.max(5, Math.ceil(v.data!.seconds + 1)));
                            const blob = await renderStillMotion(sc.still!, secs, d.studio.format === "9:16", v.data!.audio_url);
                            const f = new FormData();
                            f.append("file", blob, "zoom");
                            f.append("scene_id", sc.id);
                            f.append("seconds", String(secs));
                            return await studioUpload(`/${id}/still-motion`, f);
                          } catch {
                            return { error: "Making the voice-over failed. Try again." };
                          }
                        })}>
                        {busy === `vo-${sc.id}` ? "Recording…" : "Slow zoom + voice-over ($0.01)"}
                      </button>
                    </div>
                  );
                })()}
                {!sc.still && <p className="mt-1 text-xs text-neutral-500">Make and pick an image first.</p>}
                {sc.still && <p className="mt-1 text-xs text-neutral-500">Tip: use Slow zoom for quiet shots without dialogue (free), Animate only where people move or talk.</p>}
                <div className="mt-3">
                  {sc.status === "bezig" && (
                    <div className="flex aspect-video items-center justify-center gap-3 rounded bg-black text-sm text-neutral-300">
                      <span className="h-5 w-5 animate-spin rounded-full border-2 border-neutral-600 border-t-rose-500" /> Animating (1-3 min)…
                    </div>
                  )}
                  {sc.status === "klaar" && sc.url && <video src={sc.url} controls playsInline className="aspect-video w-full rounded bg-black" />}
                  {sc.status === "mislukt" && <p className="text-sm text-rose-400">Animation failed. Try a simpler movement.</p>}
                </div>
              </div>
            </div>
          </section>
        ))}

        <button onClick={() => update({ ...d, scenes: [...d.scenes, { ...newScene(), engine: STYLES[styleOf(d.studio.style)].engine }] })}
          disabled={d.scenes.length >= MAX_STUDIO_SCENES}
          className="w-full rounded-xl border border-dashed border-neutral-700 py-3 text-neutral-300 hover:border-rose-500 disabled:opacity-40">
          + Add new scene
        </button>
        {user && (
          <SceneImporter draftId={id} userId={user.id} disabled={locked} before={flush} onDone={() => load(true)} />
        )}
      </div>

      {/* Storyboard: eerst alle beelden goedkeuren, dan pas (dure) animatie. Zo werken profs. */}
      {withStill > 1 && (
        <section className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold">Storyboard {d.studio.storyboard_ok && <span className="text-sm text-emerald-400">✓ approved</span>}</h2>
            {boardReady && (
              <button onClick={() => update({ ...d, studio: { ...d.studio, storyboard_ok: !d.studio.storyboard_ok } })}
                className={`rounded px-4 py-1.5 text-sm font-bold ${d.studio.storyboard_ok ? "bg-neutral-800" : "bg-white text-black"}`}>
                {d.studio.storyboard_ok ? "Reopen storyboard" : "Approve storyboard"}
              </button>
            )}
          </div>
          <p className="text-xs text-neutral-500">Images cost cents, video costs dollars. Check that faces, look and story flow are right before you animate.</p>
          <div className={`mt-3 grid gap-2 ${d.studio.format === "9:16" ? "grid-cols-4 md:grid-cols-8" : "grid-cols-3 md:grid-cols-6"}`}>
            {d.scenes.map((s, i) => (
              <a key={s.id} href={`#scene-${s.id}`} className="relative block overflow-hidden rounded bg-neutral-800">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {s.still ? <img loading="lazy" decoding="async" src={s.still} alt="" className={`w-full object-cover ${d.studio.format === "9:16" ? "aspect-[9/16]" : "aspect-video"}`} />
                  : <div className={`flex w-full items-center justify-center text-xs text-neutral-500 ${d.studio.format === "9:16" ? "aspect-[9/16]" : "aspect-video"}`}>no image</div>}
                <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-[10px] font-bold">{i + 1} · {s.seconds}s</span>
                {/^slow zoom/i.test(s.prompt.trim()) && <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1 text-[10px]">zoom</span>}
              </a>
            ))}
          </div>
        </section>
      )}

      {/* Alles in één keer: handig voor lange afleveringen */}
      {(needImages.length > 1 || needAnim.length > 1 || batch) && (
        <section className="mt-6 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
          <h2 className="font-bold">Do all scenes at once</h2>
          {batch ? (
            <div className="mt-2 flex flex-wrap items-center gap-3 text-sm">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-neutral-600 border-t-rose-500" />
              {batch.label} {batch.done}/{batch.total}… keep this page open.
              <button onClick={() => (stop.current = true)} className="rounded bg-neutral-800 px-3 py-1">Stop after this one</button>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-3 text-sm">
              {needImages.length > 1 && (ask === "all-img" ? (
                <span className="flex flex-wrap items-center gap-2 rounded bg-neutral-800 px-3 py-1.5">
                  Make {nImg > 1 ? `${nImg} images` : "an image"} for {needImages.length} scenes for {pr(needImages.length * nImg * STILL_PRICE)}?
                  <button disabled={locked} onClick={() => runBatch("Making images", needImages, (s) => studioApi(`/${id}/still`, "POST", { scene_id: s.id, image_prompt: s.image_prompt, n: nImg }))} className="font-bold text-rose-300">Yes</button>
                  <button onClick={() => setAsk(null)} className="text-neutral-400">Cancel</button>
                </span>
              ) : (
                <button disabled={locked} onClick={() => setAsk("all-img")} className="rounded bg-white px-4 py-1.5 font-bold text-black disabled:opacity-40">
                  Make {nImg > 1 ? `${nImg} images each` : "images"} for {needImages.length} scenes ({pr(needImages.length * nImg * STILL_PRICE)})
                </button>
              ))}
              {needAnim.length > 1 && !d.studio.storyboard_ok && (
                <span className="rounded bg-neutral-800 px-3 py-1.5 text-neutral-300">
                  {boardReady ? "Check the storyboard below and approve it, then animate all." : "First make and pick an image for every scene (storyboard)."}
                </span>
              )}
              {needAnim.length > 1 && d.studio.storyboard_ok && (ask === "all-anim" ? (
                <span className="flex flex-wrap items-center gap-2 rounded bg-neutral-800 px-3 py-1.5">
                  Animate {needAnim.length} scenes with their picked image for {pr(animCost)}?
                  <button disabled={locked} onClick={() => runBatch("Starting animations", needAnim, (s) => studioApi(`/${id}/animate`, "POST", { scene_id: s.id, still: s.still, prompt: s.prompt, seconds: s.seconds, engine: engineOf(s.engine) }))} className="font-bold text-rose-300">Yes</button>
                  <button onClick={() => setAsk(null)} className="text-neutral-400">Cancel</button>
                </span>
              ) : (
                <button disabled={locked} onClick={() => setAsk("all-anim")} className="rounded bg-rose-600 px-4 py-1.5 font-bold disabled:opacity-40">
                  Animate {needAnim.length} scenes ({pr(animCost)})
                </button>
              ))}
            </div>
          )}
          <p className="mt-2 text-xs text-neutral-500">
            Images per scene: {[4, 1].map((k) => (
              <button key={k} type="button" onClick={() => setNImg(k)} className={`mx-0.5 rounded px-2 py-0.5 ${nImg === k ? "bg-white font-bold text-black" : "bg-neutral-800 text-neutral-300"}`}>{k}</button>
            ))} · with 4 you pick the best one. Each scene uses the first image unless you pick another. Stops when your daily budget runs out.
          </p>
        </section>
      )}

      {/* Stap 3: muziek */}
      <section className="mt-8 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
        <h2 className="text-lg font-bold"><span className="text-rose-400">3</span> Music for the whole film</h2>
        <p className="text-sm text-neutral-400">Voices and sound effects are already in each scene. The score goes on top here.</p>
        <textarea
          className={`${input} mt-2`}
          rows={2}
          maxLength={500}
          value={d.studio.music_prompt ?? ""}
          onChange={(e) => update({ ...d, studio: { ...d.studio, music_prompt: e.target.value } })}
          placeholder="E.g. dark tense sci-fi score, slow pulsing synth bass, rising strings, ends with a sudden hit"
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            disabled={locked || (d.studio.music_prompt ?? "").trim().length < 5}
            onClick={() => run("music", () => studioApi(`/${id}/music`, "POST", { music_prompt: d.studio.music_prompt }))}
            className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40"
          >
            {busy === "music" ? "Making music…" : `${d.studio.music_url ? "New music" : "Make music"} (${pr(MUSIC_PRICE)})`}
          </button>
          {d.bible?.music_url && d.bible.music_url !== d.studio.music_url && (
            <button disabled={locked} onClick={() => run("music", () => studioApi(`/${id}/music`, "POST", { reuse: true }))}
              className="rounded bg-neutral-800 px-4 py-1.5 text-sm font-bold disabled:opacity-40">Use series theme (free)</button>
          )}
          {d.studio.music_url && <audio src={d.studio.music_url} controls className="h-9" />}
        </div>
      </section>

      {/* Stap 4: montage */}
      <section className="mt-8 rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold"><span className="text-rose-400">4</span> Edit</h2>
          <div className="flex gap-2 text-sm">
            {(["film", "schoon"] as const).map((l) => (
              <button key={l} onClick={() => update({ ...d, studio: { ...d.studio, look: l } })}
                className={`rounded-full px-3 py-1 ${ (d.studio.look ?? "film") === l ? "bg-white font-bold text-black" : "bg-neutral-800"}`}>
                {l === "film" ? "Film look (grain, color, bars)" : "Clean"}
              </button>
            ))}
          </div>
        </div>
        <p className="mt-1 text-sm text-neutral-400">Scenes play back to back in this order, without gaps. Reorder them with ↑ ↓ on a scene.</p>
        <div className="mt-3">
          {ready.length ? (
            <EpisodePlayer key={`${ready.map((s) => s.url).join()}|${d.studio.music_url ?? ""}`} currentId={id}
              items={[{ id, title: d.title, label: episodic && d.episode ? `E${d.episode}` : undefined, scenes: ready.map((s) => ({ url: s.url!, seconds: s.seconds })), music: d.studio.music_url, look: d.studio.look ?? "film", poster: ready[0].still }]} />
          ) : (
            <p className="rounded bg-black p-6 text-center text-sm text-neutral-500">No animated scenes yet.</p>
          )}
        </div>
      </section>

      {/* Stap 5: publiceren */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-400">{ready.length} of {d.scenes.length} scenes done · {clock(madeSec)}</p>
        {published ? (
          <Link href={`/v/${id}`} className="rounded bg-white px-6 py-3 font-bold text-black">View published film</Link>
        ) : (
          <button
            disabled={locked || !ready.length || anyBusy}
            onClick={() => run("publish", async () => {
              const r = await studioApi(`/${id}/publish`, "POST");
              if (!r.error) router.push(`/v/${id}?new=1`);
              return r;
            })}
            className="rounded bg-rose-600 px-6 py-3 font-bold disabled:opacity-40"
          >
            <span className="text-rose-200">5</span>{" "}
            {d.challenge ? "Submit to the challenge" : episodic ? (fullEpisode || !TEASERS_ON ? `Publish episode ${d.episode ?? ""}` : `Publish as teaser for episode ${d.episode ?? ""}`) : "Publish"}
          </button>
        )}
      </div>
    </main>
  );
}

// Vast object/locatie (bv. "the Nautilus ship"): dit beeld wordt referentie in elke scène waarvan de beeldtekst die naam noemt.
function PropForm({ props, image, disabled, onChange }: {
  props: { name: string; image_url: string }[];
  image: string;
  disabled: boolean;
  onChange: (p: { name: string; image_url: string }[]) => void;
}) {
  const [name, setName] = useState("");
  const mine = props.find((p) => p.image_url === image);
  return (
    <div className="mt-2 text-xs">
      {mine ? (
        <p className="text-emerald-400">
          ✓ Fixed object “{mine.name}”: write that name in other scenes and it looks the same.{" "}
          <button type="button" disabled={disabled} onClick={() => onChange(props.filter((p) => p !== mine))} className="text-neutral-400 underline">Remove</button>
        </p>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const n = name.trim().slice(0, 40);
            if (n.length < 2) return;
            onChange([...props.filter((p) => p.name.toLowerCase() !== n.toLowerCase()), { name: n, image_url: image }].slice(-4));
            setName("");
          }}
          className="flex flex-wrap items-center gap-2"
        >
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} placeholder="e.g. the red spaceship"
            className="w-44 rounded bg-neutral-800 px-2 py-1 outline-none ring-rose-500 focus:ring-2" />
          <button disabled={disabled || name.trim().length < 2} className="rounded bg-neutral-800 px-3 py-1 font-semibold hover:bg-neutral-700 disabled:opacity-40">
            Use as fixed object
          </button>
          <span className="text-neutral-500">Same ship, house or place in every scene that names it.</span>
        </form>
      )}
    </div>
  );
}
