import { Suspense } from "react";
import ChallengePage from "@/components/pages/ChallengePage";

export default function Page() {
  return (
    <Suspense>
      <ChallengePage />
    </Suspense>
  );
}
