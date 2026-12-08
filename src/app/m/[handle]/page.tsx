import { Suspense } from "react";
import MakerProfile from "@/components/pages/MakerProfile";

export default function Page() {
  return (
    <Suspense>
      <MakerProfile />
    </Suspense>
  );
}
