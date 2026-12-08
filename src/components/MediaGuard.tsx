"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

// Next.js houdt verlaten pagina's verborgen in de DOM (display: none). Video en audio spelen daar gewoon door,
// dus na elke paginawissel alles pauzeren wat niet meer zichtbaar is (anders hoor je de vorige film nog).
export default function MediaGuard() {
  const path = usePathname();
  useEffect(() => {
    const run = () =>
      document.querySelectorAll<HTMLMediaElement>("video, audio").forEach((m) => {
        if (m.paused) return;
        const box = m.parentElement ?? m;
        if (!box.getClientRects().length) m.pause();
      });
    const raf = requestAnimationFrame(run);
    const t = setTimeout(run, 400);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [path]);
  return null;
}
