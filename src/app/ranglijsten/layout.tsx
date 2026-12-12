import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Rankings – best AI films and creators on Seedreel",
  description: "The best rated AI films and top AI filmmakers on Seedreel, by genre. Updated live.",
  alternates: { canonical: "/ranglijsten" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
