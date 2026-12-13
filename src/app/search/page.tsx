import { Suspense } from "react";
import type { Metadata } from "next";
import SearchView from "@/components/pages/SearchView";

export const metadata: Metadata = { title: "Search – Seedreel", robots: { index: false } };

export default function Page() {
  return (
    <Suspense>
      <SearchView />
    </Suspense>
  );
}
