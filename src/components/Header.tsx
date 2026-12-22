import Link from "next/link";
import { Suspense } from "react";
import { Space_Grotesk } from "next/font/google";
import AccountButton from "./AccountButton";
import InstallApp from "./InstallApp";
import BanNotice from "./BanNotice";
import HeaderShell from "./nav/HeaderShell";
import MainNav, { DesktopNav, MobileNav } from "./nav/MainNav";

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["700"] });

// Vaste hoogte (mobiel 56 + 44 px knoppenrij, desktop 64 px): de billboard schuift daar precies onder.
export default function Header() {
  return (
    <HeaderShell>
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 md:h-16 md:px-8">
        <div className="flex min-w-0 items-center gap-6 lg:gap-9">
          <Link href="/" className="flex shrink-0 items-center gap-2" aria-label="Seedreel home">
            {/* eslint-disable-next-line @next/next/no-img-element -- klein SVG-logo, next/image voegt niets toe */}
            <img src="/brand/mark-wide.svg" width={48} height={28} alt="" aria-hidden="true" className="h-7 w-auto" />
            <span className={`${grotesk.className} text-2xl font-bold tracking-tight text-neutral-100`}><span className="text-[#C6FF3D]">seed</span>reel</span>
          </Link>
          <Suspense fallback={<DesktopNav path={null} />}>
            <MainNav />
          </Suspense>
        </div>
        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <Link href="/search" aria-label="Search" title="Search" className="hidden h-8 w-8 items-center justify-center text-neutral-300 hover:text-white md:flex">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          </Link>
          <Link href="/studio" aria-label="Create a video" className="flex h-8 items-center whitespace-nowrap rounded-md bg-[#C6FF3D] w-8 justify-center text-lg font-black text-black sm:w-auto sm:px-2.5 sm:text-sm lg:hidden">
            +<span className="hidden sm:inline">&nbsp;Create</span>
          </Link>
          <Link href="/studio" className="hidden whitespace-nowrap rounded-md bg-[#C6FF3D] px-3 py-1 text-sm font-bold text-black hover:bg-white lg:block">
            + Create a video
          </Link>
          <Link href="/upload" className="hidden whitespace-nowrap rounded-md bg-[#F5C542] px-3 py-1 text-sm font-bold text-black hover:bg-white xl:block">
            + Post a video
          </Link>
          <InstallApp />
          <AccountButton />
        </div>
      </div>
      <Suspense fallback={<MobileNav path={null} />}>
        <MainNav mobile />
      </Suspense>
      <BanNotice />
    </HeaderShell>
  );
}
