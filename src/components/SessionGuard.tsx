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
      // Volledige navigatie (geen router): de herstel-sessie moet op de nieuwe pagina vers worden ingelezen.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      if (event === "PASSWORD_RECOVERY" && location.pathname !== "/reset-password") location.assign("/reset-password");
    });
    // Andere open tabbladen van Seedreel antwoorden op een ping: een nieuw tabblad (bv. link openen) blijft dan ingelogd.
    const bc = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("sr_session") : null;
    if (bc) bc.onmessage = (e) => {
      if (e.data === "ping" && sessionStorage.getItem("sr_alive") === "1") bc.postMessage("alive");
      if (e.data === "alive") sessionStorage.setItem("sr_alive", "1");
    };
    let t: ReturnType<typeof setTimeout> | undefined;
    if (localStorage.getItem("sr_session_only") === "1" && sessionStorage.getItem("sr_alive") !== "1") {
      bc?.postMessage("ping");
      t = setTimeout(() => {
        if (sessionStorage.getItem("sr_alive") === "1") return;
        localStorage.removeItem("sr_session_only");
        sb.auth.signOut();
      }, bc ? 400 : 0);
    }
    return () => { data.subscription.unsubscribe(); bc?.close(); clearTimeout(t); };
  }, []);
  return null;
}
