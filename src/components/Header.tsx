import Link from "next/link";

export default function Header() {
  return (
    <header className="sticky top-0 z-30 bg-gradient-to-b from-black/90 to-black/40 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 md:px-8">
        <div className="flex items-center gap-8">
          <Link href="/" className="text-2xl font-black tracking-tight text-rose-500">
            DEEP<span className="text-white">REEL</span>
          </Link>
          <nav className="hidden gap-5 text-sm text-neutral-300 md:flex">
            <Link href="/" className="hover:text-white">Ontdekken</Link>
            <Link href="/ranglijsten" className="hover:text-white">Ranglijsten</Link>
            <Link href="/mijn-lijst" className="hover:text-white">Mijn lijst</Link>
            <span className="cursor-not-allowed text-neutral-500" title="Komt binnenkort">Maak een film</span>
          </nav>
        </div>
        <button
          disabled
          title="Inloggen komt in de volgende stap"
          className="rounded bg-rose-600 px-4 py-1.5 text-sm font-semibold text-white opacity-60"
        >
          Inloggen
        </button>
      </div>
    </header>
  );
}
