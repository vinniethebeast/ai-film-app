"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import NotConfigured from "@/components/NotConfigured";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { TERMS_VERSION } from "@/lib/legal";

// Mailfouten van Supabase in gewone taal (standaard-mailserver mag alleen naar teamleden, plus een limiet per uur).
function friendly(m: string) {
  if (/not authorized|email_address_not_authorized/i.test(m)) return "We can’t send email to this address yet. Email seedreelstudio@gmail.com and we’ll help you in.";
  if (/rate limit|too many/i.test(m)) return "Too many emails just now. Try again in an hour, or email seedreelstudio@gmail.com.";
  return m;
}

export default function Login() {
  const router = useRouter();
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [agree, setAgree] = useState(false);
  const [remember, setRemember] = useState(true);

  // Inloggen zonder wachtwoord: Supabase mailt een eenmalige link (alleen voor bestaande accounts).
  async function magic() {
    const sb = getSupabase();
    if (!sb) return;
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ ok: false, text: "Fill in your email address first." });
    setBusy(true);
    setMsg(null);
    const back = localStorage.getItem("sr_after_login");
    const { error } = await sb.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: `${location.origin}${back && back.startsWith("/") ? back : "/profiel"}` },
    });
    setBusy(false);
    setMsg(error ? { ok: false, text: /not found|signups not allowed/i.test(error.message) ? "No account with this email yet. Create one below." : friendly(error.message) } : { ok: true, text: "Check your email and tap the link to log in." });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    setMsg(null);
    if (mode === "forgot") {
      const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: `${location.origin}/reset-password` });
      setMsg(error ? { ok: false, text: friendly(error.message) } : { ok: true, text: "Check your email for a link to set a new password." });
      setBusy(false);
      return;
    }
    if (mode === "up") {
      const { data: up, error } = await sb.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: `${location.origin}/profiel`, data: { terms_version: TERMS_VERSION, terms_at: new Date().toISOString() } },
      });
      // Staat e-mailbevestiging uit in Supabase, dan ben je meteen ingelogd.
      if (!error && up.session) {
        const back = localStorage.getItem("sr_after_login");
        localStorage.removeItem("sr_after_login");
        return router.push(back && back.startsWith("/") ? back : "/profiel");
      }
      setMsg(error ? { ok: false, text: friendly(error.message) } : { ok: true, text: "Check your email and click the confirmation link." });
    } else {
      const { error } = await sb.auth.signInWithPassword({ email, password });
      if (error) setMsg({ ok: false, text: "Wrong email or password, or your email isn't confirmed yet." });
      else {
        // "Stay logged in" uit: sessie alleen voor dit tabblad (SessionGuard logt uit bij een nieuw bezoek).
        if (remember) localStorage.removeItem("sr_session_only");
        else { localStorage.setItem("sr_session_only", "1"); sessionStorage.setItem("sr_alive", "1"); }
        // Terug naar waar je vandaan kwam (bv. de makerspagina), anders je profiel.
        const back = localStorage.getItem("sr_after_login");
        localStorage.removeItem("sr_after_login");
        return router.push(back && back.startsWith("/") ? back : "/profiel");
      }
    }
    setBusy(false);
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <main className="mx-auto max-w-sm px-4 pt-16">
      <h1 className="text-3xl font-black">{mode === "in" ? "Log in" : mode === "up" ? "Create account" : "Forgot password"}</h1>
      {!supabaseConfigured ? (
        <div className="mt-6"><NotConfigured /></div>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <input className={input} type="email" name="email" autoComplete={mode === "up" ? "email" : "username"} required placeholder="Email address" value={email} onChange={(e) => setEmail(e.target.value)} />
          {mode !== "forgot" && (
            <PasswordInput className={input} name="password" autoComplete={mode === "up" ? "new-password" : "current-password"} required minLength={8} placeholder="Password (min. 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
          )}
          {mode === "in" && (
            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 text-neutral-300">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Stay logged in
              </label>
              <button type="button" onClick={() => { setMode("forgot"); setMsg(null); }} className="text-neutral-400 underline">
                Forgot password?
              </button>
            </div>
          )}
          {mode === "up" && (
            <label className="flex items-start gap-2 text-sm text-neutral-300">
              <input type="checkbox" required className="mt-1" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
              <span>I am 16 or older and agree to the <Link href="/terms" target="_blank" className="underline">terms</Link> and <Link href="/privacy" target="_blank" className="underline">privacy statement</Link>. I am responsible for what I upload.</span>
            </label>
          )}
          <button disabled={busy || (mode === "up" && !agree)} className="w-full rounded bg-rose-600 py-2 font-bold hover:bg-rose-500 disabled:opacity-50">
            {busy ? "One moment…" : mode === "in" ? "Log in" : mode === "up" ? "Create account" : "Send reset link"}
          </button>
          {mode === "in" && (
            <button type="button" disabled={busy} onClick={magic} className="w-full rounded bg-neutral-800 py-2 text-sm font-semibold hover:bg-neutral-700 disabled:opacity-50">
              ✉️ Email me a login link (no password)
            </button>
          )}
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
        </form>
      )}
      <button onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }} className="mt-6 text-sm text-neutral-400 underline">
        {mode === "in" ? "No account yet? Create one" : "Back to log in"}
      </button>
    </main>
  );
}
