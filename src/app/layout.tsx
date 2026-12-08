import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { Suspense } from "react";
import Header from "@/components/Header";
import Tracker from "@/components/Tracker";
import BanNotice from "@/components/BanNotice";
import "./globals.css";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Seedreel – AI films by creators, for viewers",
  description: "Watch, rate and support AI films from new creators.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full bg-neutral-950 text-white">
        <Header />
        <BanNotice />
        {children}
        <Suspense>
          <Tracker />
        </Suspense>
      </body>
    </html>
  );
}
