import type { Metadata } from "next";
import { Suspense } from "react";
import BrowseView from "@/components/pages/BrowseView";

export const metadata: Metadata = { title: "Films – Seedreel" };

export default function Page() {
  return (
    <Suspense>
      <BrowseView kind="films" />
    </Suspense>
  );
}
