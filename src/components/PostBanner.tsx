import Link from "next/link";
import { MAIN_LABEL } from "@/lib/awards";

// Homepage: hoofdkeuze = zelf een film maken in de Studio; tweede keuze = een bestaande AI-video posten (gratis).
export default function PostBanner() {
  return (
    <section className="mx-auto mt-4 mb-2 max-w-7xl px-4 md:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C6FF3D]/40 bg-gradient-to-r from-[#C6FF3D]/15 via-neutral-900 to-neutral-900 p-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#F5C542]">🏆 {MAIN_LABEL}</p>
          <p className="mt-1 text-xl font-black md:text-2xl">Create or post your AI video. Win {MAIN_LABEL}.</p>
          <p className="text-sm text-neutral-400">Make one in the Seedreel Studio, or post one you made with any AI tool (free) · winners are featured on our TikTok, Instagram and YouTube</p>
        </div>
        <div className="flex flex-col items-start gap-2 sm:items-end">
          <div className="flex flex-wrap gap-3">
            <Link href="/studio" className="rounded-md bg-[#C6FF3D] px-6 py-3 text-lg font-black text-black hover:bg-white">🎬 Create a video</Link>
            <Link href="/upload" className="rounded-md bg-[#F5C542] px-6 py-3 text-lg font-black text-black hover:bg-white">⬆ Post a video</Link>
          </div>
        </div>
      </div>
    </section>
  );
}
