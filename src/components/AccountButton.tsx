"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useUser } from "@/lib/supabase/useUser";
import { getSupabase } from "@/lib/supabase/client";
import { isAdminId } from "@/lib/mod-client";
import { canCreate } from "@/lib/creators";

// Avatar met menu: profiel, dashboard, studio, beheer en uitloggen.
export default function AccountButton() {
  const { user, loading } = useUser();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    const down = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", down);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  if (loading) return <span className="h-8 w-8" />;
  if (!user)
    return (
      <Link href="/login" className="rounded bg-rose-600 px-4 py-1.5 text-sm font-semibold hover:bg-rose-500">
        Log in
      </Link>
    );

  const items: [string, string][] = [
    ["My profile", "/profiel"],
    ["Dashboard", "/dashboard"],
    ["My list", "/mijn-lijst"],
    ["Post a video", "/upload"],
    ...(canCreate(user.id) ? ([["Studio", "/studio"]] as [string, string][]) : []),
    ...(isAdminId(user.id) ? ([["Admin", "/groei"]] as [string, string][]) : []),
  ];
  const logout = async () => {
    setOpen(false);
    await getSupabase()?.auth.signOut();
    router.push("/");
  };

  return (
    <div ref={box} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-expanded={open} aria-haspopup="menu" aria-label="Account menu" className="flex items-center gap-1">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-sm font-bold">{(user.email ?? "?")[0].toUpperCase()}</span>
        <svg viewBox="0 0 24 24" className={`hidden h-3.5 w-3.5 transition-transform md:block ${open ? "rotate-180" : ""}`} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 top-full z-50 mt-3 w-52 overflow-hidden rounded-xl border border-white/10 bg-neutral-950/95 py-1.5 text-sm shadow-2xl shadow-black/60 backdrop-blur-md">
          <p className="truncate px-4 pb-1.5 pt-1 text-xs text-neutral-500">{user.email}</p>
          {items.map(([label, href]) => (
            <Link key={href} role="menuitem" href={href} onClick={() => setOpen(false)} className={`block px-4 py-2 hover:bg-white/10 ${label === "Admin" ? "text-amber-300" : "text-neutral-100"}`}>
              {label}
            </Link>
          ))}
          <div className="my-1 border-t border-white/10" />
          <button role="menuitem" onClick={logout} className="block w-full px-4 py-2 text-left text-neutral-300 hover:bg-white/10">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}
