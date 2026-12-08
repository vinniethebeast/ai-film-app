import { Suspense } from "react";
import SeriesView from "@/components/pages/SeriesView";

export default function Page() {
  return (
    <Suspense>
      <SeriesView />
    </Suspense>
  );
}
