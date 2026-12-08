import { Suspense } from "react";
import StudioEditor from "@/components/pages/StudioEditor";

export default function Page() {
  return (
    <Suspense>
      <StudioEditor />
    </Suspense>
  );
}
