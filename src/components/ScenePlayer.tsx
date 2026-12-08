"use client";

import { useEffect, useRef, useState } from "react";

// Speelt de scènes van een film naadloos achter elkaar af.
export default function ScenePlayer({ urls }: { urls: string[] }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLVideoElement>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) ref.current?.play().catch(() => {});
  }, [i]);

  if (!urls.length) return null;
  const next = urls[i + 1];

  return (
    <div className="relative">
      <video
        ref={ref}
        key={urls[i]}
        src={urls[i]}
        controls
        autoPlay
        playsInline
        onPlay={() => (started.current = true)}
        onEnded={() => next && setI(i + 1)}
        className="aspect-video w-full rounded-lg bg-black"
      />
      {next && <link rel="preload" as="video" href={next} />}
      {urls.length > 1 && (
        <div className="mt-2 flex items-center gap-2">
          {urls.map((_, n) => (
            <button
              key={n}
              onClick={() => { started.current = true; setI(n); }}
              className={`h-1.5 flex-1 rounded-full ${n === i ? "bg-rose-500" : n < i ? "bg-neutral-400" : "bg-neutral-700"}`}
              title={`Scène ${n + 1}`}
            />
          ))}
          <span className="ml-2 text-xs text-neutral-400">Scène {i + 1}/{urls.length}</span>
        </div>
      )}
    </div>
  );
}
