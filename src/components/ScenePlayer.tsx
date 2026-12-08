"use client";

import { useEffect, useRef, useState } from "react";

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>\")";

// Speelt de scènes van een film naadloos achter elkaar af, met optioneel muziek en filmlook.
export default function ScenePlayer({ urls, music, look }: { urls: string[]; music?: string; look?: "film" | "schoon" }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const started = useRef(false);
  const film = look === "film";

  useEffect(() => {
    if (started.current) ref.current?.play().catch(() => {});
  }, [i]);

  if (!urls.length) return null;
  const next = urls[i + 1];

  const onPlay = () => {
    started.current = true;
    if (audio.current) {
      audio.current.volume = 0.35;
      audio.current.play().catch(() => {});
    }
  };
  const onPause = () => {
    if (ref.current && !ref.current.ended) audio.current?.pause();
  };
  const onEnded = () => {
    if (next) return setI(i + 1);
    audio.current?.pause();
  };

  return (
    <div>
      <div className="relative overflow-hidden rounded-lg bg-black">
        <video
          ref={ref}
          key={urls[i]}
          src={urls[i]}
          controls
          autoPlay
          playsInline
          onPlay={onPlay}
          onPause={onPause}
          onEnded={onEnded}
          className="aspect-video w-full bg-black"
          style={film ? { filter: "contrast(1.08) saturate(0.88) sepia(0.08)" } : undefined}
        />
        {film && (
          <>
            <div className="pointer-events-none absolute -inset-[10%] opacity-40 mix-blend-overlay animate-[grain_0.4s_steps(3)_infinite]" style={{ backgroundImage: GRAIN }} />
            <div className="pointer-events-none absolute inset-x-0 top-0 h-[7%] bg-black" />
            <div className="pointer-events-none absolute inset-x-0 bottom-[0] h-[7%] bg-black/90" />
            <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_120px_rgba(0,0,0,0.6)]" />
          </>
        )}
      </div>
      {music && <audio ref={audio} src={music} preload="auto" />}
      {next && <link rel="preload" as="video" href={next} />}
      {urls.length > 1 && (
        <div className="mt-2 flex items-center gap-2">
          {urls.map((_, n) => (
            <button
              key={n}
              onClick={() => {
                started.current = true;
                setI(n);
              }}
              className={`h-1.5 flex-1 rounded-full ${n === i ? "bg-rose-500" : n < i ? "bg-neutral-400" : "bg-neutral-700"}`}
              title={`Scene ${n + 1}`}
            />
          ))}
          <span className="ml-2 text-xs text-neutral-400">
            Scene {i + 1}/{urls.length}
          </span>
        </div>
      )}
    </div>
  );
}
