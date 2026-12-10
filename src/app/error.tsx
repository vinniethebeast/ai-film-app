"use client";

import { useEffect } from "react";
import Link from "next/link";
import { track } from "@/lib/track";

// Vangt fouten op een pagina af: nette melding + opnieuw proberen i.p.v. een witte/vastgelopen pagina.
// Elke fout wordt gelogd als event "error" (zichtbaar in /groei).
export default function PageError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    const e = error as { message?: string; digest?: string } | null;
    const msg = e?.digest ? `server ${e.digest}` : String(e?.message ?? error ?? "unknown");
    track("error", { target: msg }).catch(() => {});
  }, [error]);

  return (
    <main className="mx-auto max-w-md px-4 pt-24 text-center">
      <p className="text-5xl">🎞️</p>
      <h1 className="mt-4 text-2xl font-black">Something went wrong</h1>
      <p className="mt-2 text-neutral-400">This page hit a snag. Try again; your work in the Studio is saved.</p>
      <div className="mt-6 flex justify-center gap-3">
        <button onClick={() => retry()} className="rounded-md bg-[#C6FF3D] px-5 py-2.5 font-bold text-black hover:bg-white">Try again</button>
        <Link href="/" className="rounded-md bg-neutral-800 px-5 py-2.5 font-bold hover:bg-neutral-700">Home</Link>
      </div>
    </main>
  );
}
