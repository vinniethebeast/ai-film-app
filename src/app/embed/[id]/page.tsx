import type { Metadata } from "next";
import { Suspense } from "react";
import EmbedPlayer from "@/components/pages/EmbedPlayer";

export const metadata: Metadata = { title: "Seedreel player", robots: { index: false } };

// Insluitbare speler (iframe op de site van een maker): alleen de film + link terug naar Seedreel.
export default function Page() {
  return (
    <Suspense>
      <EmbedPlayer />
    </Suspense>
  );
}
