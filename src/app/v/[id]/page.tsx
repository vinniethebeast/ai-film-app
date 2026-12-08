import { Suspense } from "react";
import CommunityWatch from "@/components/pages/CommunityWatch";

export default function Page() {
  return (
    <Suspense>
      <CommunityWatch />
    </Suspense>
  );
}
