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
import ConfirmButton from "@/components/ConfirmButton";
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
  const [copyErr, setCopyErr] = useState("");

  useEffect(() => {
    if (user) myVideos(user.id).then((l) => setDrafts(l.filter((v) => v.status === "concept" && !v.studio?.archived)));
  }, [user]);

  // Snelstart: één klik = nieuw project met een uitgewerkt idee, de regisseur staat direct klaar.
  async function quick(s: (typeof STARTERS)[number]) {
    setBusy(true);
    sessionStorage.setItem("sr_idea", s.idea);
    const r = await studioApi<{ id: string }>("", "POST", { title: s.title, theme: themes.includes(s.theme) ? s.theme : themes[0], series_id: null, season: 1 });
    setBusy(false);
    if (r.error) { sessionStorage.removeItem("sr_idea"); return setError(r.error); }
    router.push(`/studio/${r.data!.id}`);
  }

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
      <CreatorsPitch fromStudio />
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
              <li key={d.id} className="flex items-center gap-3">
                <Link href={`/studio/${d.id}`} className="flex flex-1 justify-between rounded bg-neutral-900 px-4 py-3 hover:bg-neutral-800">
                  <span className="flex min-w-0 items-center gap-3">
                    {(() => {
                      const sc = (d.scenes ?? []) as { still?: string; stills?: string[] }[];
                      const img = sc.map((x) => x.still ?? x.stills?.[0]).find(Boolean);
                      // eslint-disable-next-line @next/next/no-img-element
                      return img ? <img src={img} alt="" loading="lazy" className="h-9 w-16 shrink-0 rounded object-cover" /> : <span className="h-9 w-16 shrink-0 rounded bg-neutral-800" />;
                    })()}
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{d.title}</span>
                      <span className="block text-xs text-neutral-500">Started {new Date(d.created_at).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span>
                    </span>
                  </span>
                  <span className="text-sm text-neutral-400">{d.scenes?.length ?? 0} scenes · ${Number(d.cost_usd ?? 0).toFixed(2)} spent</span>
                </Link>
                <button disabled={busy} title="Make a copy to try another version"
                  onClick={async () => {
                    setBusy(true);
                    const r = await studioApi<{ id: string }>("", "POST", { title: `${d.title} (copy)`.slice(0, 80), theme: d.theme, copy_of: d.id });
                    setBusy(false);
                    if (r.error) setCopyErr(r.error);
                    else if (r.data) router.push(`/studio/${r.data.id}`);
                  }}
                  className="rounded bg-neutral-800 px-3 py-2 text-sm hover:bg-neutral-700 disabled:opacity-50">⧉ Copy</button>
                <ConfirmButton label="Remove" question="Remove this draft?" onConfirm={async () => {
                  const r = await studioApi(`/${d.id}`, "DELETE");
                  if (r.error) return r.error;
                  setDrafts((l) => l.filter((x) => x.id !== d.id));
                }} />
              </li>
            ))}
          </ul>
          {copyErr && <p className="mt-2 text-sm text-rose-400">{copyErr}</p>}
        </section>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-bold">Quick start</h2>
        <p className="text-sm text-neutral-400">No idea yet? Pick one: the director turns it into scenes, you change whatever you like.</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {STARTERS.map((s) => (
            <button key={s.title} disabled={busy} onClick={() => quick(s)}
              className="rounded-lg bg-neutral-900 p-3 text-left hover:bg-neutral-800 disabled:opacity-50">
              <span className="text-xs font-bold uppercase tracking-widest text-[#C6FF3D]">{s.theme}</span>
              <span className="block font-bold">{s.title}</span>
              <span className="block text-sm text-neutral-400">{s.idea.slice(0, 90)}…</span>
            </button>
          ))}
        </div>
      </section>

      <form onSubmit={create} className="mt-8 space-y-4 rounded-lg bg-neutral-900 p-5">
        <h2 className="text-lg font-bold">New project</h2>
        <SeriesPicker userId={user.id} value={serie} onChange={setSerie} />
        <input className={input} required maxLength={80} placeholder="Title of the film or episode" value={title} onChange={(e) => setTitle(e.target.value)} />
        <select className={input} value={theme} onChange={(e) => setTheme(e.target.value)}>
          {themes.map((t) => <option key={t}>{t}</option>)}
        </select>
        <button disabled={busy} className="w-full rounded bg-[#C6FF3D] py-3 font-black text-black hover:bg-white disabled:opacity-50">
          {busy ? "One moment…" : "Start project (free)"}
        </button>
        {error && <p className="text-sm text-rose-400">{error}</p>}
      </form>
    </main>
  );
}

// Startideeën die goed werken in AI-video: één locatie, weinig personages, sterke beelden, cliffhanger.
const STARTERS = [
  { title: "The Last Signal", theme: "Sci-fi", idea: "A lone engineer on a dying space station receives a distress call from Earth, but Earth went silent ten years ago. She traces the signal to a sealed module that should be empty. End on the door opening from the inside." },
  { title: "Room 13", theme: "Horror", idea: "A night receptionist at an old mountain hotel keeps getting calls from room 13, which has no guests and no phone. When she finally goes up, the room is set for a party that happened in 1962. End on her own photo on the wall." },
  { title: "The Lighthouse Keeper's Daughter", theme: "Fantasy", idea: "A girl on a stormy island discovers that her father's lighthouse doesn't guide ships, it keeps a sea creature asleep. Tonight the lamp breaks. End on huge eyes opening under the waves." },
  { title: "Wrong Taxi", theme: "Thriller", idea: "A businessman in a rainy neon city gets into a taxi and the driver knows his name, his secret and where he's really going. End on the driver showing a photo the businessman thought was destroyed." },
  { title: "Grandma's Robot", theme: "Comedy", idea: "A grumpy grandmother gets a helper robot from her grandson and does everything to get rid of it, until it learns to cheat at cards better than her. End on the robot winning her weekly bingo." },
  { title: "Silent Forest", theme: "Nature", idea: "One day in an ancient misty forest from sunrise to night, told through a fox, an owl and a falling oak, with no words. End on the first sprout growing from the fallen tree." },
  { title: "The Map in the Attic", theme: "Mystery", idea: "Two siblings clearing out their late uncle's attic find a hand-drawn map of their own street, with a red cross on their house dated tomorrow. They dig in the garden at night. End on the shovel hitting a metal box with their names on it." },
  { title: "Last Train Home", theme: "Romance", idea: "Two strangers miss the last train on a snowy platform and have to wait until dawn in a tiny station café. Over one night they tell each other the truth they never told anyone. End on the first train arriving and only one of them getting on." },
  { title: "Rooftop Run", theme: "Action", idea: "A courier in a near-future city has to deliver a small glowing case across the rooftops before midnight while drones chase her. End on her opening the case and finding it is counting down." },
  { title: "Paper Kingdom", theme: "Animation", idea: "In a world made entirely of folded paper, a small paper crane is the only one who can't fly. When rain threatens to soak the kingdom, she finds another way to save everyone. End on her folding herself into a boat." },
] as const;
