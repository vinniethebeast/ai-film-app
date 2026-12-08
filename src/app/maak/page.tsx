"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { canCreate } from "@/lib/creators";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { themes } from "@/lib/data";
import SeriesPicker, { type SeriesChoice } from "@/components/SeriesPicker";
import CharacterManager from "@/components/CharacterManager";
import LoadingGame from "@/components/LoadingGame";
import type { Character } from "@/lib/community";
import { MODELS, MAX_SCENES, costUsd, euro, type Quality } from "@/lib/models";

type Scene = { prompt: string; seconds: number };

export default function Maak() {
  const { user, loading } = useUser();
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState(themes[0]);
  const [quality, setQuality] = useState<Quality>("bioscoop");
  const [scenes, setScenes] = useState<Scene[]>([{ prompt: "", seconds: 10 }]);
  const [progress, setProgress] = useState<{ klaar: number; totaal: number } | null>(null);
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [mine, setMine] = useState<CommunityVideo[]>([]);
  const [serie, setSerie] = useState<SeriesChoice>({ series_id: null, season: 1 });
  const [cast, setCast] = useState<Character[]>([]);

  const [startedAt, setStartedAt] = useState(0);
  const [now, setNow] = useState(0);
  const [celebrated, setCelebrated] = useState(false);

  useEffect(() => {
    if (!user) return;
    myVideos(user.id).then((list) => {
      setMine(list);
      // Film nog bezig (bijv. na verversen)? Dan verder volgen.
      const running = list.find((v) => v.status === "bezig");
      if (running && !jobId) {
        setJobId(running.id);
        setStatus("bezig");
        setStartedAt(new Date(running.created_at).getTime());
        const n = running.scenes?.length || 1;
        setProgress({ klaar: running.scenes?.filter((x) => x.status === "klaar").length ?? 0, totaal: n });
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, status]);

  useEffect(() => {
    if (status !== "bezig") return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [status]);

  useEffect(() => {
    if (!jobId) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/generate/${jobId}`).then((r) => r.json()).catch(() => null);
      if (r?.totaal) setProgress({ klaar: r.klaar, totaal: r.totaal });
      if (r?.status && r.status !== "bezig") {
        setStatus(r.status);
        clearInterval(t);
      }
    }, 6000);
    return () => clearInterval(t);
  }, [jobId]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const { data } = await getSupabase()!.auth.getSession();
    const r = await fetch("/api/generate", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ title, theme, description, quality, scenes, ...serie }),
    });
    const j = await r.json().catch(() => ({ error: "Er ging iets mis." }));
    setBusy(false);
    if (!r.ok) return setError(j.error);
    setJobId(j.id);
    setStatus("bezig");
    setStartedAt(Date.now());
    setCelebrated(false);
    setProgress({ klaar: 0, totaal: scenes.length });
  }

  const totaal = progress?.totaal ?? 1;
  const expected = (90 + 40 * totaal) * 1000;
  const gameProgress = Math.max((progress?.klaar ?? 0) / totaal, Math.min(0.92, now && startedAt ? (now - startedAt) / expected : 0));

  const m = MODELS[quality];
  const fit = (sec: number, q: Quality) => MODELS[q].durations.reduce((a, b) => (Math.abs(b - sec) < Math.abs(a - sec) ? b : a));
  const total = scenes.reduce((t, sc) => t + sc.seconds, 0);
  const cost = costUsd(quality, scenes.map((sc) => sc.seconds));
  const setScene = (i: number, patch: Partial<Scene>) => setScenes(scenes.map((sc, n) => (n === i ? { ...sc, ...patch } : sc)));
  function pickQuality(q: Quality) {
    setQuality(q);
    setScenes(scenes.map((sc) => ({ ...sc, seconds: fit(sc.seconds, q) })));
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  if (loading) return null;
  if (!user)
    return (
      <main className="mx-auto max-w-lg px-4 pt-16">
        <h1 className="text-3xl font-black">Maak een film</h1>
        <p className="mt-4 text-neutral-300">
          <Link href="/login" className="text-rose-400 underline">Log in</Link> om met AI een film te maken.
        </p>
      </main>
    );

  if (!canCreate(user.id))
    return (
      <main className="mx-auto max-w-lg px-4 pt-16 text-center">
        <h1 className="text-3xl font-black">Maak een film</h1>
        <p className="mt-4 text-neutral-300">🎬 Films maken met AI is binnenkort voor iedereen beschikbaar.</p>
        <p className="mt-2 text-sm text-neutral-500">Kijk, beoordeel en volg makers in de tussentijd.</p>
        <Link href="/" className="mt-6 inline-block rounded bg-rose-600 px-6 py-2 font-bold">Naar Ontdekken</Link>
      </main>
    );

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-10">
      <h1 className="text-3xl font-black">Maak een film</h1>
      <p className="mt-1 text-sm text-neutral-400">Beschrijf je film scène voor scène. De AI maakt elke scène met beeld en geluid, en speelt ze achter elkaar af.</p>

      {jobId ? (
        <div className="mt-8 rounded-lg bg-neutral-900 p-6 text-center">
          {(status === "bezig" || (status === "klaar" && !celebrated)) && (
            <>
              <LoadingGame progress={gameProgress} done={status === "klaar"} onFinished={() => setCelebrated(true)} />
              <p className="mt-4 font-semibold">{status === "klaar" ? "Boom! Je film is klaar…" : "Je film wordt gemaakt…"}</p>
              {progress && progress.totaal > 1 && (
                <p className="mt-1 text-sm text-rose-300">{progress.klaar} van {progress.totaal} scènes klaar</p>
              )}
              <p className="text-sm text-neutral-400">Dit duurt meestal 2 tot 6 minuten. Je mag deze pagina open laten.</p>
            </>
          )}
          {status === "klaar" && celebrated && (
            <>
              <p className="text-lg font-bold">🎬 Je film is klaar!</p>
              <Link href={`/v/${jobId}`} className="mt-4 inline-block rounded bg-rose-600 px-6 py-2 font-bold">Bekijken</Link>
            </>
          )}
          {status === "mislukt" && <p className="text-rose-400">Het maken is mislukt. Probeer een andere prompt.</p>}
          {status !== "bezig" && (status !== "klaar" || celebrated) && (
            <button onClick={() => { setJobId(null); setStatus(""); setScenes([{ prompt: "", seconds: fit(10, quality) }]); setTitle(""); setProgress(null); }} className="mt-4 block w-full text-sm underline">
              Nog een film maken
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <Step n={1} title="Serie en personages" />
          <SeriesPicker userId={user.id} value={serie} onChange={(c) => { setSerie(c); if (!c.series_id) setCast([]); }} />
          {serie.series_id && <CharacterManager key={serie.series_id} seriesId={serie.series_id} editable onChange={setCast} />}
          <Step n={2} title="Titel, genre en kwaliteit" />
          <input className={input} required maxLength={80} placeholder="Titel" value={title} onChange={(e) => setTitle(e.target.value)} />
          <select className={input} value={theme} onChange={(e) => setTheme(e.target.value)}>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </select>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(MODELS) as Quality[]).map((q) => (
              <button type="button" key={q} onClick={() => pickQuality(q)}
                className={`rounded-lg border p-3 text-left ${quality === q ? "border-rose-500 bg-rose-600/15" : "border-neutral-800 hover:border-neutral-600"}`}>
                <p className="font-bold">{MODELS[q].label} <span className="text-xs font-normal text-neutral-400">· {MODELS[q].model}</span></p>
                <p className="text-xs text-neutral-400">{MODELS[q].blurb}</p>
              </button>
            ))}
          </div>

          <Step n={3} title="Scènes" />
          {cast.length > 0 && (
            <p className="text-xs text-neutral-400">
              Je personages: {cast.map((c) => <b key={c.id} className="mr-2 text-rose-300">{c.name}</b>)} typ gewoon hun naam in een scène.
            </p>
          )}
          <div className="space-y-3">
            {scenes.map((sc, i) => (
              <div key={i} className="rounded-lg border border-neutral-800 p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="flex items-center gap-3">
                    <span className="font-semibold">Scène {i + 1}</span>
                    {!sc.prompt && (
                      <button type="button" onClick={() => setScene(i, { prompt: TEMPLATE })} className="text-xs text-rose-400 underline">sjabloon</button>
                    )}
                  </span>
                  <div className="flex items-center gap-2">
                    <select className="rounded bg-neutral-800 px-2 py-1" value={sc.seconds} onChange={(e) => setScene(i, { seconds: Number(e.target.value) })}>
                      {m.durations.map((d) => <option key={d} value={d}>{d} sec</option>)}
                    </select>
                    {scenes.length > 1 && (
                      <button type="button" onClick={() => setScenes(scenes.filter((_, n) => n !== i))} className="text-neutral-400 hover:text-rose-400">✕</button>
                    )}
                  </div>
                </div>
                <textarea
                  className={input}
                  required
                  minLength={10}
                  maxLength={1500}
                  rows={4}
                  placeholder={i === 0
                    ? "Bijv: Wijd shot van een verroest ruimtestation rond Saturnus, de ringen gloeien goud, langzame camerabeweging naar een raam"
                    : "Wat gebeurt er daarna? Beschrijf één shot: wie, waar, wat beweegt er, en welk geluid."}
                  value={sc.prompt}
                  onChange={(e) => setScene(i, { prompt: e.target.value })}
                />
              </div>
            ))}
            {scenes.length < MAX_SCENES && (
              <button type="button" onClick={() => setScenes([...scenes, { prompt: "", seconds: sc0(scenes, m.durations) }])}
                className="w-full rounded-lg border border-dashed border-neutral-700 py-2 text-sm text-neutral-300 hover:border-rose-500">
                + Scène toevoegen
              </button>
            )}
            <p className="text-xs text-neutral-500">Tip: beschrijf per scène één shot. Te veel in één scène levert rommelige beelden op. Engels werkt het best; dialoog mag in het Engels tussen aanhalingstekens.</p>
          </div>
          <textarea className={input} maxLength={500} rows={2} placeholder="Korte beschrijving voor kijkers (optioneel)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <button disabled={busy} className="w-full rounded bg-rose-600 py-3 font-bold hover:bg-rose-500 disabled:opacity-50">
            {busy ? "Versturen…" : `🎬 Genereer film · ${total} sec · ± ${euro(cost)}`}
          </button>
          {error && <p className="text-sm text-rose-400">{error}</p>}
        </form>
      )}

      {mine.length > 0 && (
        <>
          <h2 className="mt-12 text-xl font-bold">Mijn films</h2>
          <ul className="mt-3 space-y-2">
            {mine.map((v) => (
              <li key={v.id}>
                <Link href={`/v/${v.id}`} className="flex justify-between rounded bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
                  <span>{v.title}</span>
                  <span className="text-sm text-neutral-400">{v.status === "klaar" ? `${v.views} weergaven` : v.status}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

const sc0 = (scenes: { seconds: number }[], durations: number[]) => scenes[scenes.length - 1]?.seconds ?? durations[durations.length - 1];

const TEMPLATE = `SHOT: (camera, bijv. close-up, slow push-in)
LOCATION: 
ACTION: 
DIALOGUE: Name: "..."
SOUND: 
ENDING: (cliffhanger?)`;

function Step({ n, title }: { n: number; title: string }) {
  return (
    <h2 className="flex items-center gap-2 pt-4 text-lg font-bold">
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-rose-600 text-sm">{n}</span>
      {title}
    </h2>
  );
}
