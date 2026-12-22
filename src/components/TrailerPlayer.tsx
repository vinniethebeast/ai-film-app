"use client";

import { useEffect, useRef, useState } from "react";
import type { Clip } from "@/lib/vertical";

// Speelt de trailer (korte shots) af in 9:16, met eindkaart.
export default function TrailerPlayer({ clips, title, onClose }: { clips: Clip[]; title: string; onClose: () => void }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const done = i >= clips.length;

  useEffect(() => {
    const v = ref.current;
    if (!v || done) return;
    const c = clips[i];
    const start = () => {
      v.currentTime = c.start;
      v.play().catch(() => {});
    };
    if (v.readyState >= 1) start();
    else v.onloadedmetadata = start;
  }, [i, clips, done]);

  // Esc sluit de trailer.
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);

  const onTime = () => {
    const v = ref.current;
    if (v && !done && v.currentTime >= clips[i].start + clips[i].dur) setI(i + 1);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={`Trailer: ${title}`} className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4" onClick={onClose}>
      <div className="relative aspect-[9/16] h-[85vh] max-w-full overflow-hidden rounded-xl bg-black" onClick={(e) => e.stopPropagation()}>
        {!done ? (
          <video ref={ref} key={clips[i].url} src={clips[i].url} playsInline autoPlay onTimeUpdate={onTime} onEnded={() => setI(i + 1)}
            className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center p-6 text-center">
            <p className="text-3xl font-black">{title}</p>
            <p className="mt-3 text-rose-400">Watch the full series on Seedreel</p>
            <button onClick={() => setI(0)} className="mt-6 rounded bg-white px-5 py-2 font-bold text-black">↻ Replay</button>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/70 to-transparent p-4 text-center">
          <p className="text-xs font-bold uppercase tracking-widest text-rose-400">Trailer</p>
          <p className="text-xl font-black">{title}</p>
        </div>
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-full bg-black/60 px-3 py-1">✕</button>
      </div>
    </div>
  );
}
