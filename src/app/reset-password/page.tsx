"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import PasswordInput from "@/components/PasswordInput";
import { getSupabase } from "@/lib/supabase/client";

// Link uit de "wachtwoord vergeten"-mail komt hier binnen; Supabase zet dan een herstelsessie.
export default function ResetPassword() {
  const router = useRouter();
  const [ready, setReady] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const sb = getSupabase();
    if (!sb) return;
    let done = false;
    const ok = () => { done = true; setReady(true); };
    const { data } = sb.auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY" || session) ok();
    });
    sb.auth.getSession().then(({ data: d }) => { if (d.session) ok(); });
    const t = setTimeout(() => { if (!done) setReady(false); }, 4000);
    return () => { data.subscription.unsubscribe(); clearTimeout(t); };
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== again) return setMsg({ ok: false, text: "Passwords don't match." });
    const sb = getSupabase();
    if (!sb) return;
    setBusy(true);
    const { error } = await sb.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg({ ok: false, text: error.message });
    localStorage.removeItem("sr_session_only");
    setMsg({ ok: true, text: "Password saved. You're logged in." });
    setTimeout(() => router.push("/profiel"), 1200);
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <main className="mx-auto max-w-sm px-4 pt-16">
      <h1 className="text-3xl font-black">New password</h1>
      {ready === false ? (
        <p className="mt-6 text-sm text-neutral-300">
          This link has expired or was already used.{" "}
          <Link href="/login" className="underline">Request a new one</Link>.
        </p>
      ) : (
        <form onSubmit={submit} className="mt-6 space-y-3">
          <PasswordInput className={input} name="new-password" autoComplete="new-password" required minLength={8} placeholder="New password (min. 8 characters)" value={password} onChange={(e) => setPassword(e.target.value)} />
          <PasswordInput className={input} autoComplete="new-password" required minLength={8} placeholder="Repeat new password" value={again} onChange={(e) => setAgain(e.target.value)} />
          <button disabled={busy || !ready} className="w-full rounded bg-rose-600 py-2 font-bold hover:bg-rose-500 disabled:opacity-50">
            {busy ? "One moment…" : ready ? "Save password" : "Checking link…"}
          </button>
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
        </form>
      )}
    </main>
  );
}
