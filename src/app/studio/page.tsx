"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import TermsGate from "@/components/TermsGate";
import { canCreate } from "@/lib/creators";
import CreatorsPitch from "@/components/CreatorsPitch";
import BuyCredits, { useCredits } from "@/components/BuyCredits";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { studioApi } from "@/lib/studio-client";
import { themes } from "@/lib/data";
import SeriesPicker, { type SeriesChoice } from "@/components/SeriesPicker";

export default function StudioHome() {
  const router = useRouter();
  const { user, loading } = useUser();
  const credits = useCredits();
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
  if (loading || (user && !canCreate(user.id) && !credits)) return null;
  if (!user || (!canCreate(user.id) && (credits?.balance ?? 0) <= 0))
    return (
      <CreatorsPitch />
    );

  return (
    <main className="mx-auto max-w-3xl px-4 pb-16 pt-10">
      <TermsGate />
      <h1 className="text-3xl font-black">🎬 Studio</h1>
      {!canCreate(user.id) && <div className="mt-4"><BuyCredits compact /></div>}
      <p className="mt-1 text-neutral-400">
        This is how good AI filmmakers work: first make a few <b>images</b> per scene and pick the best, then let that image
        <b> move</b> with voice and sound, add <b>music</b>, and <b>publish</b>. Every step shows what it costs.
      </p>

      {drafts.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-bold">Continue editing</h2>
          <ul className="mt-2 space-y-2">
            {drafts.map((d) => (
              <li key={d.id}>
                <Link href={`/studio/${d.id}`} className="flex justify-between rounded bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
                  <span className="font-semibold">{d.title}</span>
                  <span className="text-sm text-neutral-400">{d.scenes?.length ?? 0} scenes · ${Number(d.cost_usd ?? 0).toFixed(2)} spent</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form onSubmit={create} className="mt-8 space-y-4 rounded-lg bg-neutral-900 p-5">
        <h2 className="text-lg font-bold">New project</h2>
        <SeriesPicker userId={user.id} value={serie} onChange={setSerie} />
        <input className={input} required maxLength={80} placeholder="Title of the film or episode" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className={input} value={theme} onChange={(e) => setTheme(e.target.value)}>
          {themes.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button disabled={busy} className="w-full rounded bg-rose-600 py-3 font-bold hover:bg-rose-500 disabled:opacity-50">
          {busy ? "One moment…" : "Start project (free)"}
        </button>
        {error && <p className="text-sm text-rose-400">{error}</p>}
      </form>
    </main>
  );
}
