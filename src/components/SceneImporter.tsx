"use client";

import { useEffect, useState } from "react";
import { myVideos, type CommunityVideo } from "@/lib/community";
import { studioApi } from "@/lib/studio-client";
import { clock, readyScenes, runtime } from "@/lib/episodes";

// Snippets uit je andere films toevoegen (gratis), bv. teasers samenvoegen tot een aflevering van 5+ minuten.
export default function SceneImporter({ draftId, userId, disabled, before, onDone }: {
  draftId: string;
  userId: string;
  disabled?: boolean;
  before: () => Promise<void>; // eerst lokale tekst opslaan
  onDone: (added: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const [films, setFilms] = useState<CommunityVideo[] | null>(null);
  const [pick, setPick] = useState<Record<string, number[]>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open || films) return;
    myVideos(userId).then((l) => setFilms(l.filter((v) => v.id !== draftId && v.status === "klaar" && runtime(v) > 0)));
  }, [open, films, userId, draftId]);

  async function add(film: CommunityVideo, idx: number[]) {
    setBusy(film.id);
    setErr("");
    await before();
    const r = await studioApi<{ added: number }>(`/${draftId}/import`, "POST", { from_video_id: film.id, scene_idx: idx });
    setBusy(null);
    if (r.error) return setErr(r.error);
    setPick((p) => ({ ...p, [film.id]: [] }));
    onDone(r.data?.added ?? 0);
  }

  if (!open)
    return (
      <button onClick={() => setOpen(true)} disabled={disabled}
        className="w-full rounded-xl border border-dashed border-neutral-700 py-3 text-neutral-300 hover:border-rose-500 disabled:opacity-40">
        + Add scenes from your other films (free)
      </button>
    );

  return (
    <section className="rounded-xl border border-neutral-700 bg-neutral-900/60 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-bold">Add scenes from your films</h3>
        <button onClick={() => setOpen(false)} className="text-sm text-neutral-400">Close</button>
      </div>
      <p className="text-sm text-neutral-400">Click scenes to pick them, or add a whole film. They’re added at the end; reorder with ↑ ↓.</p>
      {films === null ? (
        <p className="mt-3 text-sm text-neutral-500">Loading…</p>
      ) : films.length === 0 ? (
        <p className="mt-3 text-sm text-neutral-500">No other finished films yet.</p>
      ) : (
        <ul className="mt-3 max-h-[28rem] space-y-4 overflow-y-auto pr-1">
          {films.map((f) => {
            const sc = readyScenes(f.scenes);
            const list = sc.length ? sc : [{ url: f.video_url!, seconds: 8, status: "klaar", prompt: "" } as NonNullable<CommunityVideo["scenes"]>[number]];
            const sel = pick[f.id] ?? [];
            return (
              <li key={f.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-semibold">{f.title} <span className="font-normal text-neutral-500">· {list.length} {list.length === 1 ? "scene" : "scenes"} · {clock(runtime(f))}</span></p>
                  <div className="flex gap-2">
                    {sel.length > 0 && (
                      <button onClick={() => add(f, sel)} disabled={busy !== null} className="rounded bg-rose-600 px-3 py-1 text-xs font-bold disabled:opacity-40">
                        {busy === f.id ? "Adding…" : `Add ${sel.length} picked`}
                      </button>
                    )}
                    <button onClick={() => add(f, [])} disabled={busy !== null} className="rounded bg-white px-3 py-1 text-xs font-bold text-black disabled:opacity-40">
                      {busy === f.id && !sel.length ? "Adding…" : "Add all"}
                    </button>
                  </div>
                </div>
                <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
                  {list.slice(0, 40).map((s, i) => {
                    const on = sel.includes(i);
                    return (
                      <button key={i} title={`Scene ${i + 1} · ${s.seconds} sec`}
                        onClick={() => setPick((p) => ({ ...p, [f.id]: on ? sel.filter((x) => x !== i) : [...sel, i].sort((a, b) => a - b) }))}
                        className={`relative w-28 shrink-0 overflow-hidden rounded ring-2 ${on ? "ring-rose-500" : "ring-transparent hover:ring-neutral-600"}`}>
                        {s.still ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img loading="lazy" decoding="async" src={s.still} alt="" className="aspect-video w-full object-cover" />
                        ) : (
                          <video playsInline src={`${s.url}#t=1`} preload="metadata" muted className="aspect-video w-full object-cover" />
                        )}
                        <span className="absolute bottom-0.5 right-1 rounded bg-black/70 px-1 text-[10px]">{s.seconds}s</span>
                        {on && <span className="absolute left-1 top-0.5 text-sm">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {err && <p className="mt-2 text-sm text-rose-400">{err}</p>}
    </section>
  );
}
