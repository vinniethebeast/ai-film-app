import Link from "next/link";
import { MAIN_LABEL } from "@/lib/awards";

// Homepage: iedereen uitnodigen hun beste AI-video te posten (gratis), met de hoofdprijs als lokkertje.
export default function PostBanner() {
  return (
    <section className="mx-auto mt-4 mb-2 max-w-7xl px-4 md:px-8">
      <Link href="/upload" className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#F5C542]/40 bg-gradient-to-r from-[#F5C542]/15 via-neutral-900 to-neutral-900 p-5 hover:border-[#F5C542]">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[#F5C542]">🏆 {MAIN_LABEL}</p>
          <p className="mt-1 text-xl font-black md:text-2xl">Post your best AI video. Win {MAIN_LABEL}.</p>
          <p className="text-sm text-neutral-400">Free · made with any AI tool · winners are featured on our TikTok, Instagram and YouTube</p>
        </div>
        <span className="rounded-md bg-[#F5C542] px-5 py-2.5 font-bold text-black">Post a video</span>
      </Link>
    </section>
  );
}
