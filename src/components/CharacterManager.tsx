"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { charactersOf, type Character } from "@/lib/community";

// Vaste personages van een serie: één portret + uiterlijk + stem, gebruikt in elke scène.
export default function CharacterManager({ seriesId, editable, onChange }: { seriesId: string; editable: boolean; onChange?: (list: Character[]) => void }) {
  const [list, setList] = useState<Character[]>([]);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [look, setLook] = useState("");
  const [voice, setVoice] = useState("");
  const [voiceOnly, setVoiceOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    charactersOf(seriesId).then(setList);
  }, [seriesId]);
  useEffect(() => {
    onChange?.(list);
  }, [list, onChange]);

  async function add() {
    setBusy(true);
    setErr("");
    const { data } = await getSupabase()!.auth.getSession();
    const r = await fetch("/api/characters", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${data.session?.access_token}` },
      body: JSON.stringify({ series_id: seriesId, name, look, voice, voice_only: voiceOnly }),
    });
    const j = await r.json().catch(() => ({ error: "Er ging iets mis." }));
    setBusy(false);
    if (!r.ok) return setErr(j.error);
    setList([...list, j]);
    setName(""); setLook(""); setVoice(""); setVoiceOnly(false); setOpen(false);
  }

  async function toggleVoice(c: Character) {
    const { error } = await getSupabase()!.from("characters").update({ voice_only: !c.voice_only }).eq("id", c.id);
    if (!error) setList(list.map((x) => (x.id === c.id ? { ...x, voice_only: !c.voice_only } : x)));
  }

  async function remove(id: string) {
    await getSupabase()!.from("characters").delete().eq("id", id);
    setList(list.filter((c) => c.id !== id));
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";

  if (!editable && !list.length) return null;
  return (
    <div className="rounded-lg border border-neutral-800 p-3">
      <p className="text-sm font-semibold">Vaste personages</p>
      {editable && (
        <p className="text-xs text-neutral-500">Beschrijf je personages één keer. In je scènes typ je daarna alleen hun naam: uiterlijk en stem worden automatisch toegevoegd (vast gezicht bij Bioscoop).</p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {list.map((c) => (
          <div key={c.id} className="w-36 text-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.image_url && !c.voice_only ? (
              <img src={c.image_url} alt={c.name} className="aspect-[3/4] w-full rounded object-cover" />
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center rounded bg-neutral-800 text-3xl">🎙</div>
            )}
            <p className="mt-1 font-bold">{c.name}</p>
            <p className="line-clamp-3 text-neutral-400">{c.look}</p>
            {c.voice && <p className="mt-0.5 line-clamp-2 text-neutral-500">🎙 {c.voice}</p>}
            {editable && (
              <div className="mt-1 flex flex-col items-start gap-0.5">
                <label className="flex items-center gap-1 text-neutral-400">
                  <input type="checkbox" checked={Boolean(c.voice_only)} onChange={() => toggleVoice(c)} /> alleen stem
                </label>
                <button type="button" onClick={() => remove(c.id)} className="text-neutral-500 underline">verwijderen</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {editable && list.length < 4 && (
        open ? (
          <div className="mt-3 space-y-2">
            <input className={input} maxLength={40} placeholder="Naam, bijv. Mara" value={name} onChange={(e) => setName(e.target.value)} />
            <textarea className={input} rows={3} maxLength={600} placeholder="Uiterlijk (Engels werkt het best): woman, 35, short black hair, scar on left cheek, worn grey colony uniform" value={look} onChange={(e) => setLook(e.target.value)} />
            <input className={input} maxLength={300} placeholder="Stem: low, calm female voice, slight rasp" value={voice} onChange={(e) => setVoice(e.target.value)} />
            <label className="flex items-center gap-2 text-sm text-neutral-300">
              <input type="checkbox" checked={voiceOnly} onChange={(e) => setVoiceOnly(e.target.checked)} />
              Alleen stem, niet in beeld (bijv. een AI, verteller of stem door de radio)
            </label>
            <div className="flex items-center gap-3">
              <button type="button" disabled={busy} onClick={add} className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-50">
                {busy ? "Bezig…" : voiceOnly ? "Personage maken (gratis)" : "Personage maken (± $0.03)"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="text-sm text-neutral-400 underline">Annuleren</button>
            </div>
            {err && <p className="text-sm text-rose-400">{err}</p>}
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="mt-3 rounded border border-dashed border-neutral-700 px-3 py-1.5 text-sm hover:border-rose-500">
            + Personage toevoegen
          </button>
        )
      )}
    </div>
  );
}
