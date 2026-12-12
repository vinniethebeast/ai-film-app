import { Suspense } from "react";
import type { Metadata } from "next";
import ChallengePage from "@/components/pages/ChallengePage";

export const metadata: Metadata = {
  title: "Episode Challenge – make the next episode on Seedreel",
  description: "Every month one open AI series: make the next episode, viewers vote, the winner becomes canon.",
  alternates: { canonical: "/challenge" },
};

export default function Page() {
  return (
    <Suspense>
      <ChallengePage />
    </Suspense>
  );
}
