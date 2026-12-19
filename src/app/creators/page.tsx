import type { Metadata } from "next";
import CreatorsPitch from "@/components/CreatorsPitch";

export const metadata: Metadata = {
  title: "Create AI series – Seedreel for creators",
  description: "Publish AI series with real stories and get them seen: daily clips on our socials, awards, challenges, and soon fan funding.",
  alternates: { canonical: "/creators" },
};

export default function Page() {
  return <CreatorsPitch />;
}
