"use client";

import { useEffect } from "react";
import { getSupabase } from "@/lib/supabase/client";

// Zonder "Stay logged in": uitloggen zodra de browser/het tabblad opnieuw geopend wordt.
export default function SessionGuard() {
  useEffect(() => {
    if (localStorage.getItem("sr_session_only") !== "1") return;
    if (sessionStorage.getItem("sr_alive") === "1") return;
    localStorage.removeItem("sr_session_only");
    getSupabase()?.auth.signOut();
  }, []);
  return null;
}
