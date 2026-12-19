import type { Metadata } from "next";
import UploadForm from "@/components/pages/UploadForm";

export const metadata: Metadata = {
  title: "Post your AI video – Seedreel",
  description: "Post your best AI video for free and win Film of the Week.",
  alternates: { canonical: "/upload" },
};

export default function Page() {
  return <UploadForm />;
}
