import type { Metadata } from "next";
import { Geist } from "next/font/google";
import Header from "@/components/Header";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Seedreel – AI-films van makers, voor kijkers",
  description: "Bekijk, beoordeel en steun AI-films van nieuwe makers.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="nl" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-neutral-950 text-white">
        <Header />
        {children}
      </body>
    </html>
  );
}
