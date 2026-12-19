import type { Metadata } from "next";
import { Suspense } from "react";
import BrowseView from "@/components/pages/BrowseView";

export const metadata: Metadata = {
  title: "Films – Seedreel",
  description: "Watch short AI films by creators from all over the world. Free, no account needed.",
  alternates: { canonical: "/films" },
};

export default function Page() {
  return (
    <Suspense>
      <BrowseView kind="films" />
    </Suspense>
  );
}
