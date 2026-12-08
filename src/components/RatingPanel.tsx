"use client";

import { useState } from "react";
import { actions, useStore } from "@/lib/store";
import { deelscores, formatScore, type Video } from "@/lib/data";

function Scale({ value, onChange, small }: { value: number; onChange: (n: number) => void; small?: boolean }) {
  return (
    <div className="flex gap-1">
      {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
        <button
          key={n}
          onClick={() => onChange(n)}
          className={`${small ? "h-7 w-7 text-xs" : "h-9 w-9 text-sm"} rounded font-bold transition ${
            n <= value ? "bg-rose-600" : "bg-neutral-800 hover:bg-neutral-700"
          }`}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

export default function RatingPanel({ video }: { video: Video }) {
  const s = useStore();
  const mine = s.ratings[video.id];
  const [open, setOpen] = useState(false);
  const [cijfer, setCijfer] = useState(0);
  const [deel, setDeel] = useState<Record<string, number>>({});

  const stemmen = video.stemmen + (mine ? 1 : 0);
  const publiek = mine ? (video.publiek * video.stemmen + mine.cijfer) / stemmen : video.publiek;

  return (
    <div className="rounded-lg bg-neutral-900 p-4">
      <div className="flex flex-wrap items-center gap-6">
        <Score label="Publiekscijfer" value={publiek} sub={`${stemmen.toLocaleString("nl-NL")} stemmen`} />
        <Score label="Kennerscijfer" value={video.kenner} sub="ervaren kijkers" />
        <div className="ml-auto">
          {mine ? (
            <p className="text-sm text-neutral-300">
              Jouw cijfer: <span className="text-lg font-bold text-rose-400">{mine.cijfer}</span>{" "}
              <button className="ml-2 underline" onClick={() => { setCijfer(mine.cijfer); setDeel(mine.deel); setOpen(true); }}>
                wijzigen
              </button>
            </p>
          ) : (
            !open && (
              <button onClick={() => setOpen(true)} className="rounded-full bg-white px-5 py-2 text-sm font-bold text-black">
                ★ Geef een cijfer
              </button>
            )
          )}
        </div>
      </div>

      {open && (
        <div className="mt-5 space-y-4 border-t border-neutral-800 pt-4">
          <div>
            <p className="mb-2 font-semibold">Totaalcijfer</p>
            <Scale value={cijfer} onChange={setCijfer} />
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            {deelscores.map((d) => (
              <div key={d}>
                <p className="mb-1 text-sm text-neutral-400">{d} <span className="text-neutral-600">(optioneel)</span></p>
                <Scale small value={deel[d] ?? 0} onChange={(n) => setDeel({ ...deel, [d]: n })} />
              </div>
            ))}
          </div>
          <button
            disabled={!cijfer}
            onClick={() => { actions.rate(video.id, { cijfer, deel }); setOpen(false); }}
            className="rounded-full bg-rose-600 px-6 py-2 font-bold disabled:opacity-40"
          >
            Opslaan
          </button>
        </div>
      )}
    </div>
  );
}

function Score({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wider text-neutral-400">{label}</p>
      <p className="text-3xl font-black">{formatScore(value)}</p>
      <p className="text-xs text-neutral-500">{sub}</p>
    </div>
  );
}
