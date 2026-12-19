import type { Metadata } from "next";
import { Suspense } from "react";
import BrowseView from "@/components/pages/BrowseView";

export const metadata: Metadata = {
  title: "Series – Seedreel",
  description: "Watch AI-made series with real stories, episode by episode. Free, no account needed.",
  alternates: { canonical: "/series" },
};

export default function Page() {
  return (
    <Suspense>
      <BrowseView kind="series" />
    </Suspense>
  );
}
