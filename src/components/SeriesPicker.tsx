"use client";

import { useEffect, useState } from "react";
import { createSeries, seriesOfUser, type Series } from "@/lib/community";

export type SeriesChoice = { series_id: string | null; season: number };

// Kies: losse film, bestaande serie of nieuwe serie, plus seizoen.
export default function SeriesPicker({ userId, value, onChange }: { userId: string; value: SeriesChoice; onChange: (c: SeriesChoice) => void }) {
  const [list, setList] = useState<Series[]>([]);
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    seriesOfUser(userId).then(setList);
  }, [userId]);

  async function create() {
    if (!title.trim()) return;
    const r = await createSeries(title.trim());
    if ("error" in r) return setErr("Serie aanmaken mislukt.");
    setList([...list, r.data!]);
    onChange({ series_id: r.data!.id, season: 1 });
    setCreating(false);
    setTitle("");
  }

  const input = "rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <div className="rounded-lg border border-neutral-800 p-3">
      <p className="mb-2 text-sm font-semibold">Hoort bij</p>
      <div className="flex flex-wrap gap-2">
        <select
          className={`${input} flex-1`}
          value={creating ? "__new" : value.series_id ?? ""}
          onChange={(e) => {
            if (e.target.value === "__new") return setCreating(true);
            setCreating(false);
            onChange({ series_id: e.target.value || null, season: value.season });
          }}
        >
          <option value="">Losse film (geen serie)</option>
          {list.map((s) => <option key={s.id} value={s.id}>Serie: {s.title}</option>)}
          <option value="__new">+ Nieuwe serie…</option>
        </select>
        {value.series_id && !creating && (
          <label className="flex items-center gap-2 text-sm">
            Seizoen
            <input type="number" min={1} max={99} className={`${input} w-20`} value={value.season}
              onChange={(e) => onChange({ ...value, season: Math.max(1, Number(e.target.value) || 1) })} />
          </label>
        )}
      </div>
      {creating && (
        <div className="mt-2 flex gap-2">
          <input className={`${input} flex-1`} maxLength={80} placeholder="Naam van de serie" value={title} onChange={(e) => setTitle(e.target.value)} />
          <button type="button" onClick={create} className="rounded bg-white px-4 font-bold text-black">Aanmaken</button>
        </div>
      )}
      {err && <p className="mt-1 text-sm text-rose-400">{err}</p>}
    </div>
  );
}
