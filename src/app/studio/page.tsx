"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { canCreate } from "@/lib/creators";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { studioApi } from "@/lib/studio-client";
import { themes } from "@/lib/data";
import SeriesPicker, { type SeriesChoice } from "@/components/SeriesPicker";

export default function StudioHome() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [drafts, setDrafts] = useState<CommunityVideo[]>([]);
  const [title, setTitle] = useState("");
  const [theme, setTheme] = useState(themes[0]);
  const [serie, setSerie] = useState<SeriesChoice>({ series_id: null, season: 1 });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (user) myVideos(user.id).then((l) => setDrafts(l.filter((v) => v.status === "concept")));
  }, [user]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const r = await studioApi<{ id: string }>("", "POST", { title, theme, ...serie });
    setBusy(false);
    if (r.error) return setError(r.error);
    router.push(`/studio/${r.data!.id}`);
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";
  if (loading) return null;
  if (!user || !canCreate(user.id))
    return (
      <main className="mx-auto max-w-lg px-4 pt-16 text-center">
        <h1 className="text-3xl font-black">Studio</h1>
        <p className="mt-4 text-neutral-300">De studio is binnenkort voor iedereen beschikbaar.</p>
      </main>
    );

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-10">
      <h1 className="text-3xl font-black">🎬 Studio</h1>
      <p className="mt-1 text-neutral-400">
        Zo werken goede AI-filmmakers: eerst per scène een paar <b>beelden</b> maken en de beste kiezen, dan dat beeld laten
        <b> bewegen</b> met stem en geluid, <b>muziek</b> eronder, en <b>publiceren</b>. Je ziet bij elke stap wat het kost.
      </p>

      {drafts.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Verder werken</h2>
          <ul className="mt-2 space-y-2">
            {drafts.map((d) => (
              <li key={d.id}>
                <Link href={`/studio/${d.id}`} className="flex justify-between rounded bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
                  <span className="font-semibold">{d.title}</span>
                  <span className="text-sm text-neutral-400">{d.scenes?.length ?? 0} scènes · ${Number(d.cost_usd ?? 0).toFixed(2)} uitgegeven</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={create} className="mt-8 space-y-4 rounded-lg bg-neutral-900 p-5">
        <h2 className="text-lg font-bold">Nieuw project</h2>
        <SeriesPicker userId={user.id} value={serie} onChange={setSerie} />
        <input className={input} required maxLength={80} placeholder="Titel van de film of aflevering" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className={input} value={theme} onChange={(e) => setTheme(e.target.value)}>
          {themes.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button disabled={busy} className="w-full rounded bg-rose-600 py-3 font-bold hover:bg-rose-500 disabled:opacity-50">
          {busy ? "Even geduld…" : "Project starten (gratis)"}
        </button>
        {error && <p className="text-sm text-rose-400">{error}</p>}
      </form>
    </main>
  );
}
