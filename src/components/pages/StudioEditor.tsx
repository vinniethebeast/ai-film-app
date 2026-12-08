"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { studioApi, type Draft, type StudioScene } from "@/lib/studio-client";
import { ENGINES, engineOf, fitDuration, MUSIC_PRICE, STILL_PRICE, STYLES, styleOf, type Engine, type FilmStyle } from "@/lib/models";
import DirectorPanel, { type Plan } from "@/components/DirectorPanel";
import CharacterManager from "@/components/CharacterManager";
import ScenePlayer from "@/components/ScenePlayer";
import type { Character } from "@/lib/community";

const usd = (n: number) => `$${n.toFixed(2)}`;
const newScene = (): StudioScene => ({ id: Math.random().toString(36).slice(2, 10), image_prompt: "", prompt: "", seconds: 6, engine: "veo", stills: [], status: "leeg" });

export default function StudioEditor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading } = useUser();
  const [d, setD] = useState<Draft | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null); // welke knop bezig is
  const [cast, setCast] = useState<Character[]>([]);
  const [saved, setSaved] = useState(true);
  const [castKey, setCastKey] = useState(0);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const load = useCallback(async () => {
    const r = await studioApi<Draft>(`/${id}`);
    if (r.error) return setError(r.error);
    setD((prev) => {
      if (!prev) return r.data!;
      // Behoud lokale tekst-wijzigingen, neem gegenereerde resultaten over
      const byId = new Map(r.data!.scenes.map((s) => [s.id, s]));
      return {
        ...r.data!,
        title: prev.title,
        studio: { ...r.data!.studio, music_prompt: prev.studio.music_prompt, look: prev.studio.look, style: prev.studio.style },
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
    const t = setInterval(load, 6000);
    return () => clearInterval(t);
  }, [anyBusy, load]);

  // Automatisch opslaan van teksten
  function update(next: Draft) {
    setD(next);
    setSaved(false);
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      await studioApi(`/${id}`, "PATCH", { title: next.title, scenes: next.scenes, studio: next.studio });
      setSaved(true);
    }, 800);
  }
  async function flush() {
    if (!d) return;
    clearTimeout(saveTimer.current);
    await studioApi(`/${id}`, "PATCH", { title: d.title, scenes: d.scenes, studio: d.studio });
    setSaved(true);
  }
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
    update({ ...d, title: p.title || d.title, studio: { ...d.studio, music_prompt: p.music_prompt || d.studio.music_prompt }, scenes: empty ? fresh : [...d.scenes, ...fresh] });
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

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-8 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1">
          <Link href="/studio" className="text-sm text-neutral-400 hover:underline">← Studio</Link>
          <input
            value={d.title}
            onChange={(e) => update({ ...d, title: e.target.value })}
            className="mt-1 w-full bg-transparent text-3xl font-black outline-none"
          />
        </div>
        <div className="text-right text-sm">
          <p className="text-neutral-400">Spent on this project</p>
          <p className="text-xl font-bold">{usd(d.cost_usd)}</p>
          <p className="text-xs text-neutral-500">{saved ? "Saved" : "Saving…"}</p>
        </div>
      </div>

      {error && <p className="mt-4 rounded bg-rose-600/20 p-3 text-sm text-rose-200">{error}</p>}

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
      </div>

      <div className="mt-6">
        <DirectorPanel draftId={id} style={d.studio.style} seriesId={d.series_id} castNames={cast.map((c) => c.name)}
          onApply={applyPlan} onCast={() => setCastKey((k) => k + 1)}
          startOpen={d.scenes.every((s) => !s.image_prompt.trim() && !s.prompt.trim())} />
      </div>

      {d.series_id && (
        <div className="mt-6">
          <CharacterManager key={castKey} seriesId={d.series_id} editable onChange={setCast} />
        </div>
      )}
      {!d.series_id && d.challenge && (
        <div className="mt-6">
          <CharacterManager seriesId={d.challenge.series_id} editable={false} onChange={setCast} />
        </div>
      )}

      <div className="mt-8 space-y-6">
        {d.scenes.map((sc, idx) => (
          <section key={sc.id} className="rounded-xl border border-neutral-800 bg-neutral-900/60 p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Scene {idx + 1}</h2>
              <div className="flex items-center gap-2 text-sm">
                <button disabled={idx === 0} onClick={() => { const s = [...d.scenes]; [s[idx - 1], s[idx]] = [s[idx], s[idx - 1]]; update({ ...d, scenes: s }); }} className="px-2 disabled:opacity-30" title="Move up">↑</button>
                <button disabled={idx === d.scenes.length - 1} onClick={() => { const s = [...d.scenes]; [s[idx + 1], s[idx]] = [s[idx], s[idx + 1]]; update({ ...d, scenes: s }); }} className="px-2 disabled:opacity-30" title="Move down">↓</button>
                {d.scenes.length > 1 && (
                  <button onClick={() => update({ ...d, scenes: d.scenes.filter((s) => s.id !== sc.id) })} className="px-2 text-neutral-400 hover:text-rose-400" title="Delete">✕</button>
                )}
              </div>
            </div>

            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {/* Stap 1: beeld */}
              <div>
                <p className="mb-1 text-sm font-semibold"><span className="text-rose-400">1</span> Image: what do you see?</p>
                <textarea
                  className={input}
                  rows={4}
                  maxLength={1500}
                  value={sc.image_prompt}
                  onChange={(e) => setScene(sc.id, { image_prompt: e.target.value })}
                  placeholder={`One moment, like a photo. E.g. ${cast[0]?.name ?? "Mara"} kneels in a dark corridor, red alarm light on her face, holding a flashlight, looking at a door.`}
                />
                <button
                  disabled={busy !== null || sc.image_prompt.trim().length < 10}
                  onClick={() => run(`still-${sc.id}`, () => studioApi(`/${id}/still`, "POST", { scene_id: sc.id, image_prompt: sc.image_prompt }))}
                  className="mt-2 rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40"
                >
                  {busy === `still-${sc.id}` ? "Making images…" : `Make 2 images (${usd(2 * STILL_PRICE)})`}
                </button>
                {sc.stills.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {sc.stills.map((u) => (
                      <button key={u} onClick={() => setScene(sc.id, { still: u })} className={`overflow-hidden rounded ring-2 ${sc.still === u ? "ring-rose-500" : "ring-transparent hover:ring-neutral-600"}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={u} alt="" className="aspect-video w-full object-cover" />
                      </button>
                    ))}
                  </div>
                )}
                {sc.stills.length > 0 && <p className="mt-1 text-xs text-neutral-500">Click the best image. Not right? Change the text and make new ones.</p>}
              </div>

              {/* Stap 2: beweging */}
              <div>
                <p className="mb-1 text-sm font-semibold"><span className="text-rose-400">2</span> Motion, dialogue and sound</p>
                <textarea
                  className={input}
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
                    disabled={busy !== null || !sc.still || sc.prompt.trim().length < 5 || sc.status === "bezig"}
                    onClick={() => run(`anim-${sc.id}`, () => studioApi(`/${id}/animate`, "POST", { scene_id: sc.id, still: sc.still, prompt: sc.prompt, seconds: sc.seconds, engine: engineOf(sc.engine) }))}
                    className="rounded bg-rose-600 px-4 py-1.5 text-sm font-bold disabled:opacity-40"
                  >
                    {sc.status === "klaar" ? "Animate again" : "Animate"} ({usd(sc.seconds * ENGINES[engineOf(sc.engine)].perSec)})
                  </button>
                </div>
                {!sc.still && <p className="mt-1 text-xs text-neutral-500">Make and pick an image first.</p>}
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

        <button onClick={() => update({ ...d, scenes: [...d.scenes, newScene()] })} className="w-full rounded-xl border border-dashed border-neutral-700 py-3 text-neutral-300 hover:border-rose-500">
          + Add scene
        </button>
      </div>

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
            disabled={busy !== null || (d.studio.music_prompt ?? "").trim().length < 5}
            onClick={() => run("music", () => studioApi(`/${id}/music`, "POST", { music_prompt: d.studio.music_prompt }))}
            className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40"
          >
            {busy === "music" ? "Making music…" : `${d.studio.music_url ? "New music" : "Make music"} (${usd(MUSIC_PRICE)})`}
          </button>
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
        <p className="mt-1 text-sm text-neutral-400">Scenes play back to back in this order. Reorder them with ↑ ↓ on a scene.</p>
        <div className="mt-3">
          {ready.length ? (
            <ScenePlayer key={ready.map((s) => s.url).join()} urls={ready.map((s) => s.url!)} music={d.studio.music_url} look={d.studio.look ?? "film"} />
          ) : (
            <p className="rounded bg-black p-6 text-center text-sm text-neutral-500">No animated scenes yet.</p>
          )}
        </div>
      </section>

      {/* Stap 5: publiceren */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-neutral-400">{ready.length} of {d.scenes.length} scenes done · {ready.reduce((t, s) => t + s.seconds, 0)} sec</p>
        {published ? (
          <Link href={`/v/${id}`} className="rounded bg-white px-6 py-3 font-bold text-black">View published film</Link>
        ) : (
          <button
            disabled={busy !== null || !ready.length || anyBusy}
            onClick={() => run("publish", async () => {
              const r = await studioApi(`/${id}/publish`, "POST");
              if (!r.error) router.push(`/v/${id}`);
              return r;
            })}
            className="rounded bg-rose-600 px-6 py-3 font-bold disabled:opacity-40"
          >
            <span className="text-rose-200">5</span> {d.challenge ? "Submit to the challenge" : "Publish"}
          </button>
        )}
      </div>
    </main>
  );
}
