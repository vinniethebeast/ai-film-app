import type { Metadata } from "next";
import { Suspense } from "react";
import LinksView from "@/components/pages/LinksView";

export const metadata: Metadata = {
  title: "Seedreel – watch the full series",
  description: "AI series with new episodes every week. Watch free, vote on what happens next.",
};

// Link-in-bio voor @seedreel.ai (TikTok, Instagram, YouTube). Korte adressen: /tt, /ig, /yt.
export default function Page() {
  return (
    <Suspense>
      <LinksView />
    </Suspense>
  );
}
