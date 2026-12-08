"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { useUser } from "@/lib/supabase/useUser";
import { attachSource, captureVisit } from "@/lib/track";

export default function Tracker() {
  const path = usePathname();
  const { user } = useUser();

  useEffect(() => {
    captureVisit();
  }, [path]);

  useEffect(() => {
    if (user) attachSource(user.id, user.created_at);
  }, [user]);

  return null;
}
