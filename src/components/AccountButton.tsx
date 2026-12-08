"use client";

import Link from "next/link";
import { useUser } from "@/lib/supabase/useUser";
import { isAdminId } from "@/lib/mod-client";

export default function AccountButton() {
  const { user, loading } = useUser();
  if (loading) return <span className="h-8 w-20" />;
  if (user)
    return (
      <div className="flex items-center gap-4">
      {isAdminId(user.id) && <Link href="/groei" className="text-sm font-semibold text-amber-300 hover:text-amber-200">Admin</Link>}
      <Link href="/dashboard" className="text-sm text-neutral-300 hover:text-white">Dashboard</Link>
      <Link href="/profiel" className="flex h-8 w-8 items-center justify-center rounded-full bg-rose-600 text-sm font-bold" title="My profile">
        {(user.email ?? "?")[0].toUpperCase()}
      </Link>
      </div>
    );
  return (
    <Link href="/login" className="rounded bg-rose-600 px-4 py-1.5 text-sm font-semibold hover:bg-rose-500">
      Log in
    </Link>
  );
}
