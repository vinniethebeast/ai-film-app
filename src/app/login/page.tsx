"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import NotConfigured from "@/components/NotConfigured";

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    if (mode === "up") {
      const { error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${location.origin}/profiel` },
      });
      setMsg(error ? { ok: false, text: error.message } : { ok: true, text: "Check je mail en klik op de bevestigingslink." });
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: "Onjuist e-mailadres of wachtwoord, of je mail is nog niet bevestigd." });
      else return router.push("/profiel");
    }
    setBusy(false);
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <main className="mx-auto max-w-sm px-4 pt-16">
      <h1 className="text-3xl font-black">{mode === "in" ? "Inloggen" : "Account maken"}</h1>
      {!supabaseConfigured ? (
        <div className="mt-6"><NotConfigured /></div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input className={input} type="email" required placeholder="E-mailadres" value={email} onChange={(e) => setEmail(e.target.value)} />
          <input className={input} type="password" required minLength={8} placeholder="Wachtwoord (min. 8 tekens)" value={password} onChange={(e) => setPassword(e.target.value)} />
          <button disabled={busy} className="w-full rounded bg-rose-600 py-2 font-bold hover:bg-rose-500 disabled:opacity-50">
            {busy ? "Even geduld…" : mode === "in" ? "Inloggen" : "Account maken"}
          </button>
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
        </form>
      )}
      <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="mt-6 text-sm text-neutral-400 underline">
        {mode === "in" ? "Nog geen account? Maak er een" : "Heb je al een account? Log in"}
      </button>
    </main>
  );
}
