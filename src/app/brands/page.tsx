import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Seedreel for Brands – product placement in AI series",
  description: "Put your product inside AI series that people binge. Pick creators by reach, followers and ratings.",
  alternates: { canonical: "/brands" },
};

// Seedreel for Brands: eerste versie = uitleg + contact. Later: eigen omgeving met makers zoeken en boeken.
const MAIL = "seedreelstudio@gmail.com";
const POINTS = [
  { t: "Inside the story", d: "Your product appears in the scene itself, not as an ad before it. AI makes placement fast and cheap to change." },
  { t: "Pick creators on data", d: "Every creator has public views, followers, star ratings from viewers and experts, and a Seedreel score." },
  { t: "Reach beyond the app", d: "Episodes are cut into clips for TikTok, Instagram and YouTube, so your placement travels with them." },
  { t: "Brand-safe", d: "Every film is moderated and labelled as AI. Real faces are never used without consent." },
];

export default function Page() {
  const subject = encodeURIComponent("Seedreel for Brands");
  const body = encodeURIComponent("Brand:\nProduct:\nBudget (approx.):\nTimeline:\n");
  return (
    <main className="mx-auto max-w-4xl px-4 pb-20 pt-12 md:px-8">
      <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#C6FF3D]">Seedreel for Brands</p>
      <h1 className="mt-2 text-4xl font-black md:text-5xl">Be part of the story.</h1>
      <p className="mt-3 max-w-2xl text-lg text-neutral-300">Product placement in AI series that people binge, made by creators you choose.</p>
      <a href={`mailto:${MAIL}?subject=${subject}&body=${body}`} className="mt-6 inline-block rounded-md bg-[#C6FF3D] px-6 py-3 font-bold text-black">
        Talk to us
      </a>
      <div className="mt-12 grid gap-4 md:grid-cols-2">
        {POINTS.map((p) => (
          <div key={p.t} className="rounded-xl bg-neutral-900 p-5">
            <h2 className="font-bold">{p.t}</h2>
            <p className="mt-1 text-sm text-neutral-400">{p.d}</p>
          </div>
        ))}
      </div>
      <p className="mt-10 text-sm text-neutral-400">
        See who’s rising: <Link href="/ranglijsten" className="font-semibold text-white underline">Rankings</Link> ·{" "}
        Are you a creator? <Link href="/creators" className="font-semibold text-white underline">Start here</Link>
      </p>
    </main>
  );
}
