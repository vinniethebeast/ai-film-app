"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { themes } from "@/lib/data";
import SeriesPicker, { type SeriesChoice } from "@/components/SeriesPicker";

export default function Maak() {
  const { user, loading } = useUser();
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState(themes[0]);
  const [prompt, setPrompt] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [jobId, setJobId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>("");
  const [mine, setMine] = useState<CommunityVideo[]>([]);
  const [serie, setSerie] = useState<SeriesChoice>({ series_id: null, season: 1 });

  useEffect(() => {
    if (user) myVideos(user.id).then(setMine);
  }, [user, status]);

  useEffect(() => {
    if (!jobId) return;
    const t = setInterval(async () => {
      const r = await fetch(`/api/generate/${jobId}`).then((r) => r.json()).catch(() => null);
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
      body: JSON.stringify({ title, theme, prompt, description, ...serie }),
    });
    const j = await r.json().catch(() => ({ error: "Er ging iets mis." }));
    setBusy(false);
    if (!r.ok) return setError(j.error);
    setJobId(j.id);
    setStatus("bezig");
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

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-10">
      <h1 className="text-3xl font-black">Maak een film</h1>
      <p className="mt-1 text-sm text-neutral-400">Beschrijf je scène. De AI (Veo 3.1 Lite) maakt er een clip van 8 seconden met geluid van.</p>

      {jobId ? (
        <div className="mt-8 rounded-lg bg-neutral-900 p-6 text-center">
          {status === "bezig" && (
            <>
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-neutral-700 border-t-rose-500" />
              <p className="mt-4 font-semibold">Je film wordt gemaakt…</p>
              <p className="text-sm text-neutral-400">Dit duurt meestal 1 tot 3 minuten. Je mag deze pagina open laten.</p>
            </>
          )}
          {status === "klaar" && (
            <>
              <p className="text-lg font-bold">🎬 Je film is klaar!</p>
              <Link href={`/v/${jobId}`} className="mt-4 inline-block rounded bg-rose-600 px-6 py-2 font-bold">Bekijken</Link>
            </>
          )}
          {status === "mislukt" && <p className="text-rose-400">Het maken is mislukt. Probeer een andere prompt.</p>}
          {status !== "bezig" && (
            <button onClick={() => { setJobId(null); setStatus(""); setPrompt(""); setTitle(""); }} className="mt-4 block w-full text-sm underline">
              Nog een film maken
            </button>
          )}
        </div>
      ) : (
        <form onSubmit={submit} className="mt-8 space-y-4">
          <input className={input} required maxLength={80} placeholder="Titel" value={title} onChange={(e) => setTitle(e.target.value)} />
          <SeriesPicker userId={user.id} value={serie} onChange={setSerie} />
          <select className={input} value={theme} onChange={(e) => setTheme(e.target.value)}>
            {themes.map((t) => <option key={t}>{t}</option>)}
          </select>
          <textarea
            className={input}
            required
            minLength={10}
            maxLength={1500}
            rows={5}
            placeholder="Prompt, bijv: Een astronaut loopt in slow motion door een neonverlichte straat in Tokio, regen, filmische belichting"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
          <textarea className={input} maxLength={500} rows={2} placeholder="Korte beschrijving voor kijkers (optioneel)" value={description} onChange={(e) => setDescription(e.target.value)} />
          <button disabled={busy} className="w-full rounded bg-rose-600 py-3 font-bold hover:bg-rose-500 disabled:opacity-50">
            {busy ? "Versturen…" : "🎬 Genereer film"}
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
