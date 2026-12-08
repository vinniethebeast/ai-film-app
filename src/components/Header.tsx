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
          <Link href="/" className="flex shrink-0 items-center gap-1" aria-label="Seedreel home">
            <svg viewBox="0 0 100 100" className="h-9 w-9" aria-hidden="true">
              <g transform="translate(-2 0)" fill="#C6FF3D">
                <path d="M33 37 L33 83 L73 60 Z" stroke="#C6FF3D" strokeWidth="6" strokeLinejoin="round" />
                <path d="M47 31 C46 23 39 19 31 20 C31 27 38 32 47 31 Z" fill="#71912A" />
                <path d="M47 48 L47 27" stroke="#C6FF3D" strokeWidth="5" strokeLinecap="round" />
                <path d="M47 28 C47 17 56 11 66 12 C66 22 58 28 47 28 Z" />
              </g>
            </svg>
            <span className={`${grotesk.className} text-2xl font-bold tracking-tight text-neutral-100`}><span className="text-[#C6FF3D]">seed</span>reel</span>
          </Link>
          <Suspense fallback={<DesktopNav path={null} />}>
            <MainNav />
          </Suspense>
        </div>
        <div className="flex shrink-0 items-center gap-2 md:gap-3">
          <Link href="/studio" className="hidden rounded-md border border-[#C6FF3D]/60 px-3 py-1 text-sm font-semibold text-[#C6FF3D] hover:bg-[#C6FF3D] hover:text-black lg:block">
            + Create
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
