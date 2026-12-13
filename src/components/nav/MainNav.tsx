"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { genreBySlug } from "@/lib/genres";
import GenreMenu, { chip } from "./GenreMenu";

type Item = { href: string; label: string; match: (p: string) => boolean; wide?: boolean };

const BEFORE: Item[] = [
  { href: "/", label: "Home", match: (p) => p === "/" },
  { href: "/series", label: "Series", match: (p) => p === "/series" || p.startsWith("/serie/") },
  { href: "/films", label: "Films", match: (p) => p === "/films" },
];
const AFTER: Item[] = [
  { href: "/mijn-lijst", label: "My list", match: (p) => p === "/mijn-lijst" },
  { href: "/challenge", label: "Challenge", match: (p) => p.startsWith("/challenge"), wide: true },
  { href: "/ranglijsten", label: "Rankings", match: (p) => p === "/ranglijsten", wide: true },
];

const genreOf = (path: string | null) => {
  const m = path?.match(/^\/genre\/([^/?#]+)/);
  return m ? genreBySlug(decodeURIComponent(m[1])) ?? null : null;
};

export function DesktopNav({ path }: { path: string | null }) {
  const link = (i: Item) => {
    const on = path !== null && i.match(path);
    return (
      <Link
        key={i.href}
        href={i.href}
        aria-current={on ? "page" : undefined}
        className={`relative whitespace-nowrap ${i.wide ? "hidden lg:block" : ""} ${
          on ? "font-semibold text-white after:absolute after:inset-x-0 after:-bottom-1.5 after:h-0.5 after:rounded-full after:bg-[#C6FF3D]" : "text-neutral-300 hover:text-white"
        }`}
      >
        {i.label}
      </Link>
    );
  };
  return (
    <nav className="hidden items-center gap-5 text-sm md:flex lg:gap-6">
      {BEFORE.map(link)}
      <GenreMenu variant="desktop" current={genreOf(path)} active={Boolean(path?.startsWith("/genre/"))} />
      {AFTER.map(link)}
    </nav>
  );
}

// Mobiel: een rij knoppen onder de kopbalk (Home zit onder het logo).
export function MobileNav({ path }: { path: string | null }) {
  const link = (i: Item) => (
    <Link key={i.href} href={i.href} aria-current={path !== null && i.match(path) ? "page" : undefined} className={chip(path !== null && i.match(path))}>
      {i.label}
    </Link>
  );
  return (
    <nav className="flex h-11 items-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
      <Link href="/search" aria-label="Search" aria-current={path === "/search" ? "page" : undefined} className={chip(path === "/search")}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="my-0.5"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
      </Link>
      {BEFORE.slice(1).map(link)}
      <GenreMenu variant="mobile" current={genreOf(path)} active={Boolean(path?.startsWith("/genre/"))} />
      {AFTER.map(link)}
    </nav>
  );
}

export default function MainNav({ mobile = false }: { mobile?: boolean }) {
  const path = usePathname();
  return mobile ? <MobileNav path={path} /> : <DesktopNav path={path} />;
}
