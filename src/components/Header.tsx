import Link from "next/link";
import { Space_Grotesk } from "next/font/google";
import AccountButton from "./AccountButton";
import InstallApp from "./InstallApp";

const grotesk = Space_Grotesk({ subsets: ["latin"], weight: ["700"] });

export default function Header() {
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-b from-black/90 to-black/40 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-1" aria-label="Seedreel home">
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
          <nav className="hidden gap-5 text-sm text-neutral-300 md:flex">
            <Link href="/" className="hover:text-white">Discover</Link>
            <Link href="/ranglijsten" className="hover:text-white">Rankings</Link>
            <Link href="/mijn-lijst" className="hover:text-white">My list</Link>
            <Link href="/challenge" className="hover:text-white">Challenge</Link>
            <Link href="/studio" className="hover:text-white">Studio</Link>
            <Link href="/maak" className="font-semibold text-rose-400 hover:text-rose-300">+ Make a film</Link>
          </nav>
        </div>
        <div className="flex items-center gap-2 md:gap-3">
          <InstallApp />
          <AccountButton />
        </div>
      </div>
    </header>
  );
}
