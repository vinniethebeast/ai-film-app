import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Seedreel Studio – create your own AI film",
  description: "Idea to script to scenes: make an AI film or series with a director assistant, then win Film of the Week.",
  alternates: { canonical: "/studio" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
