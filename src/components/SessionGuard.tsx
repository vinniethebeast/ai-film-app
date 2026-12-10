"use client";

import { useEffect } from "react";
import { getSupabase } from "@/lib/supabase/client";

// 1) Zonder "Stay logged in": uitloggen zodra de browser/het tabblad opnieuw geopend wordt.
// 2) Komt de "wachtwoord vergeten"-link op een andere pagina binnen (bv. home, als Supabase naar de Site URL stuurt),
//    dan alsnog door naar /reset-password om een nieuw wachtwoord te kiezen.
export default function SessionGuard() {
  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    if (location.pathname !== "/reset-password" && /type=recovery/.test(location.hash)) {
      location.replace(`/reset-password${location.hash}`);
      return;
    }
    const { data } = sb.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY" && location.pathname !== "/reset-password") location.assign("/reset-password");
    });
    if (localStorage.getItem("sr_session_only") === "1" && sessionStorage.getItem("sr_alive") !== "1") {
      localStorage.removeItem("sr_session_only");
      sb.auth.signOut();
    }
    return () => data.subscription.unsubscribe();
  }, []);
  return null;
}
