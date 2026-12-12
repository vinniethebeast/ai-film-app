"use client";

import { useEffect, useRef, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import { charactersOf, type Character } from "@/lib/community";
import { PORTRAIT_PRICE } from "@/lib/models";
import { priceMult } from "@/lib/pricing";
import type { FilmCharacter } from "@/lib/studio-client";

// Verkleint een foto in de browser (max 1600px, JPEG), zodat uploaden snel gaat en onder de limiet blijft.
async function shrink(file: File): Promise<Blob> {
  const img = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(img.width, img.height));
  const c = document.createElement("canvas");
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b ?? file), "image/jpeg", 0.9));
}

async function auth() {
  const { data } = await getSupabase()!.auth.getSession();
  return { authorization: `Bearer ${data.session?.access_token}` };
}

type Any = Character | (FilmCharacter & { series_id?: string });

// Vaste personages: één portret + uiterlijk + stem, gebruikt in elke scène.
// Voor een serie (seriesId) of voor één losse film (draftId zonder seriesId). Portret uit een beschrijving of uit een eigen foto.
export default function CharacterManager({ seriesId, draftId, filmCast, editable, onChange, onSpent }: {
  seriesId?: string | null;
  draftId?: string; // project waar de kosten op komen (en waar eigen personages van een losse film staan)
  filmCast?: FilmCharacter[];
  editable: boolean;
  onChange?: (list: Character[]) => void;
  onSpent?: () => void;
}) {
  const { user } = useUser();
  const film = !seriesId;
  const [list, setList] = useState<Any[]>(film ? (filmCast ?? []) : []);
  const [open, setOpen] = useState<"" | "photo" | "text">("");
  const [name, setName] = useState("");
  const [look, setLook] = useState("");
  const [voice, setVoice] = useState("");
  const [voiceOnly, setVoiceOnly] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const pick = useRef<HTMLInputElement>(null);
  const price = `$${(PORTRAIT_PRICE * priceMult(user?.id)).toFixed(2)}`;

  useEffect(() => {
    if (seriesId) charactersOf(seriesId).then(setList);
  }, [seriesId]);
  useEffect(() => {
    onChange?.(list as Character[]);
  }, [list, onChange]);

  function reset() {
    setName(""); setLook(""); setVoice(""); setVoiceOnly(false); setFile(null); setPreview(""); setConsent(false); setOpen("");
  }

  async function add() {
    setBusy(true);
    setErr("");
    const fd = new FormData();
    if (seriesId) fd.set("series_id", seriesId);
    if (draftId) fd.set("draft_id", draftId);
    fd.set("name", name); fd.set("look", look); fd.set("voice", voice);
    if (voiceOnly) fd.set("voice_only", "1");
    if (open === "photo" && file) {
      fd.set("photo", await shrink(file), "photo.jpg");
      fd.set("consent", consent ? "1" : "0");
    }
    const r = await fetch("/api/characters", { method: "POST", headers: await auth(), body: fd });
    const j = await r.json().catch(() => ({ error: "Something went wrong." }));
    setBusy(false);
    if (!r.ok) return setErr(j.error);
    setList(film && j.cast ? j.cast : [...list, j]);
    onSpent?.();
    reset();
  }

  async function toggleVoice(c: Any) {
    if (film) {
      const r = await fetch("/api/characters", { method: "PATCH", headers: { ...(await auth()), "content-type": "application/json" }, body: JSON.stringify({ draft_id: draftId, id: c.id, voice_only: !c.voice_only }) });
      const j = await r.json().catch(() => null);
      if (j?.cast) setList(j.cast);
      return;
    }
    const { error } = await getSupabase()!.from("characters").update({ voice_only: !c.voice_only }).eq("id", c.id);
    if (!error) setList(list.map((x) => (x.id === c.id ? { ...x, voice_only: !c.voice_only } : x)));
  }

  async function remove(id: string) {
    if (film) {
      const r = await fetch("/api/characters", { method: "PATCH", headers: { ...(await auth()), "content-type": "application/json" }, body: JSON.stringify({ draft_id: draftId, id, remove: true }) });
      const j = await r.json().catch(() => null);
      if (j?.cast) setList(j.cast);
      return;
    }
    await getSupabase()!.from("characters").delete().eq("id", id);
    setList(list.filter((c) => c.id !== id));
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 text-sm outline-none ring-rose-500 focus:ring-2";
  const ready = name.trim() && (open === "photo" ? file && consent : voiceOnly || look.trim().length >= 10);

  if (!editable && !list.length) return null;
  return (
    <div className="rounded-lg border border-neutral-800 p-3">
      <p className="text-sm font-semibold">{film ? "Your characters" : "Fixed characters"}</p>
      {editable && (
        <p className="text-xs text-neutral-500">Make your characters once (from a description or a photo). In your scenes you only type their name: the same face and voice come back every time.</p>
      )}
      <div className="mt-3 flex flex-wrap gap-3">
        {list.map((c) => (
          <div key={c.id} className="w-36 text-xs">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {c.image_url && !c.voice_only ? (
              <img loading="lazy" decoding="async" src={c.image_url} alt={c.name} className="aspect-[3/4] w-full rounded object-cover" />
            ) : (
              <div className="flex aspect-[3/4] items-center justify-center rounded bg-neutral-800 text-3xl">🎙</div>
            )}
            <p className="mt-1 font-bold">{c.name}</p>
            <p className="line-clamp-3 text-neutral-400">{c.look}</p>
            {c.voice && <p className="mt-0.5 line-clamp-2 text-neutral-500">🎙 {c.voice}</p>}
            {editable && (
              <div className="mt-1 flex flex-col items-start gap-0.5">
                <label className="flex items-center gap-1 text-neutral-400">
                  <input type="checkbox" checked={Boolean(c.voice_only)} onChange={() => toggleVoice(c)} /> voice only
                </label>
                <button type="button" onClick={() => remove(c.id)} className="text-neutral-500 underline">delete</button>
              </div>
            )}
          </div>
        ))}
      </div>
      {editable && list.length < 4 && (
        open ? (
          <div className="mt-3 space-y-2">
            <input className={input} maxLength={40} placeholder="Name, e.g. Mara" value={name} onChange={(e) => setName(e.target.value)} />
            {open === "photo" ? (
              <>
                <input ref={pick} type="file" accept="image/jpeg,image/png,image/webp" className="hidden"
                  onChange={(e) => { const f = e.target.files?.[0] ?? null; setFile(f); setPreview(f ? URL.createObjectURL(f) : ""); }} />
                <button type="button" onClick={() => pick.current?.click()} className="flex items-center gap-3 rounded border border-dashed border-neutral-600 p-2 text-sm hover:border-rose-500">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {preview ? <img loading="lazy" decoding="async" src={preview} alt="" className="h-20 w-16 rounded object-cover" /> : <span className="text-2xl">📷</span>}
                  <span>{file ? "Pick another photo" : "Pick a photo: one face, sharp, looking at the camera"}</span>
                </button>
                <input className={input} maxLength={600} placeholder="Optional: wardrobe or extra details (we describe the face for you)" value={look} onChange={(e) => setLook(e.target.value)} />
              </>
            ) : (
              <textarea className={input} rows={3} maxLength={600} placeholder="Look: woman, 35, short black hair, scar on left cheek, worn grey colony uniform" value={look} onChange={(e) => setLook(e.target.value)} />
            )}
            <input className={input} maxLength={300} placeholder="Voice: low, calm female voice, slight rasp" value={voice} onChange={(e) => setVoice(e.target.value)} />
            {open === "text" && (
              <label className="flex items-center gap-2 text-sm text-neutral-300">
                <input type="checkbox" checked={voiceOnly} onChange={(e) => setVoiceOnly(e.target.checked)} />
                Voice only, not on screen (e.g. an AI, narrator or radio voice)
              </label>
            )}
            {open === "photo" && (
              <label className="flex items-start gap-2 rounded bg-neutral-800/60 p-2 text-xs text-neutral-300">
                <input type="checkbox" className="mt-0.5" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span>This is me, or I have this person’s written permission to use their face in public AI films. They are 18 or older and not a famous person. I am responsible for this photo (<a href="/terms" target="_blank" className="underline">terms</a>).</span>
              </label>
            )}
            <div className="flex items-center gap-3">
              <button type="button" disabled={busy || !ready} onClick={add} className="rounded bg-white px-4 py-1.5 text-sm font-bold text-black disabled:opacity-40">
                {busy ? (open === "photo" ? "Checking photo and making portrait…" : "Working…") : voiceOnly ? "Create character (free)" : `Create character (${price})`}
              </button>
              <button type="button" onClick={reset} className="text-sm text-neutral-400 underline">Cancel</button>
            </div>
            {err && <p className="text-sm text-rose-400">{err}</p>}
          </div>
        ) : (
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setOpen("photo")} className="rounded border border-dashed border-neutral-700 px-3 py-1.5 text-sm hover:border-rose-500">
              📷 From a photo
            </button>
            <button type="button" onClick={() => setOpen("text")} className="rounded border border-dashed border-neutral-700 px-3 py-1.5 text-sm hover:border-rose-500">
              ✏️ From a description
            </button>
          </div>
        )
      )}
    </div>
  );
}
