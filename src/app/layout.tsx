import Link from "next/link";
import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import Header from "@/components/Header";
import Tracker from "@/components/Tracker";
import MediaGuard from "@/components/MediaGuard";
import SessionGuard from "@/components/SessionGuard";
import KeyShortcuts from "@/components/KeyShortcuts";
import "./globals.css";
import { SITE_URL } from "@/lib/site";
import { preconnect } from "react-dom";
import { SUPABASE_URL } from "@/lib/supabase/config";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  alternates: { types: { "application/rss+xml": [{ url: "/feed.xml", title: "Seedreel – new AI films" }] } },
  title: "Seedreel – AI films by creators, for viewers",
  description: "Watch, rate and support AI films from new creators.",
  openGraph: {
    type: "website",
    siteName: "Seedreel",
    url: SITE_URL,
    title: "Seedreel – AI films by creators, for viewers",
    description: "Watch, rate and support AI films from new creators.",
  },
  twitter: { card: "summary_large_image" },
  applicationName: "Seedreel",
  // Als app op het beginscherm van iPhone/iPad: volledig scherm, zwarte statusbalk.
  appleWebApp: { capable: true, title: "Seedreel", statusBarStyle: "black" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#0B0B0E",
  colorScheme: "dark", // donkere scrollbalken, keuzelijsten en vinkjes van de browser
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  // Posters, video's en data komen van Supabase: verbinding alvast openen (snellere eerste beelden).
  preconnect(SUPABASE_URL, { crossOrigin: "anonymous" });
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-neutral-950 text-white">
        <link rel="search" type="application/opensearchdescription+xml" title="Seedreel" href="/opensearch.xml" />
        <a href="#content" className="sr-only z-[100] rounded bg-[#C6FF3D] px-4 py-2 font-bold text-black focus:not-sr-only focus:fixed focus:px-4 focus:py-2 focus:left-3 focus:top-3">Skip to content</a>
        <Header />
        <div id="content" tabIndex={-1} className="outline-none">{children}</div>
        <footer className="mt-16 border-t border-neutral-900 px-4 py-6 text-center text-xs text-neutral-500">
          <Link href="/ranglijsten" className="hover:text-neutral-300">Rankings</Link> · <Link href="/challenge" className="hover:text-neutral-300">Challenge</Link> · <Link href="/creators" className="hover:text-neutral-300">For creators</Link> · <Link href="/brands" className="hover:text-neutral-300">For brands</Link> · <Link href="/terms" className="hover:text-neutral-300">Terms</Link> · <Link href="/privacy" className="hover:text-neutral-300">Privacy</Link> · <a href="mailto:seedreelstudio@gmail.com" className="hover:text-neutral-300">Report or contact</a> · <a href="/feed.xml" className="hover:text-neutral-300">RSS</a> · All films are made with AI
        </footer>
        <Suspense>
          <Tracker />
          <MediaGuard />
          <SessionGuard />
          <KeyShortcuts />
        </Suspense>
      </body>
    </html>
  );
}
