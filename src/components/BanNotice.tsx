"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";

// Melding bovenaan voor een geblokkeerd account.
export default function BanNotice() {
  const { user } = useUser();
  const [banned, setBanned] = useState(false);
  useEffect(() => {
    if (!user) return;
    getSupabase()?.from("profiles").select("*").eq("id", user.id).maybeSingle()
      .then(({ data }) => setBanned(Boolean((data as { banned_at?: string | null } | null)?.banned_at)));
  }, [user]);
  if (!user || !banned) return null;
  return (
    <div className="bg-rose-700 px-4 py-2 text-center text-sm font-semibold">
      Your account has been blocked. You can still watch, but you can’t post, review or comment.
    </div>
  );
}
