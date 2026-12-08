import { Suspense } from "react";
import GenreView from "@/components/pages/GenreView";

export default function Page() {
  return (
    <Suspense>
      <GenreView />
    </Suspense>
  );
}
