import Link from "next/link";
import AccountButton from "./AccountButton";

export default function Header() {
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-b from-black/90 to-black/40 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-2xl font-black tracking-tight text-rose-500">
            DEEP<span className="text-white">REEL</span>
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
        <AccountButton />
      </div>
    </header>
  );
}
