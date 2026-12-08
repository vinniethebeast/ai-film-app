"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import NotConfigured from "@/components/NotConfigured";

type Profile = { handle: string | null; name: string | null; bio: string | null; level: string };

export default function Profiel() {
  const router = useRouter();
  const { user, loading } = useUser();
  const [p, setP] = useState<Profile | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (supabaseConfigured && !user) {
      router.push("/login");
      return;
    }
    if (!user) return;
    getSupabase()!
      .from("profiles").select("handle,name,bio,level").eq("id", user.id).single()
      .then(({ data }: { data: Profile | null }) => setP(data ?? { handle: "", name: "", bio: "", level: "Rookie" }));
  }, [user, loading, router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!p || !user) return;
    setSaving(true);
    setMsg(null);
    const { error } = await getSupabase()!
      .from("profiles")
      .update({ handle: p.handle?.toLowerCase() || null, name: p.name, bio: p.bio })
      .eq("id", user.id);
    if (!error) {
      router.push("/");
      return;
    }
    setSaving(false);
    setMsg(
      error
        ? { ok: false, text: error.code === "23505" ? "Die gebruikersnaam is al bezet." : "Gebruikersnaam: 3-20 tekens, alleen a-z, 0-9 en _." }
        : { ok: true, text: "Opgeslagen." },
    );
  }

  async function logout() {
    await getSupabase()!.auth.signOut();
    router.push("/");
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <main className="mx-auto max-w-lg px-4 pt-12 pb-16">
      <h1 className="text-3xl font-black">Mijn profiel</h1>
      {!supabaseConfigured && <div className="mt-6"><NotConfigured /></div>}
      {!p && supabaseConfigured && <p className="mt-6 text-neutral-400">Laden…</p>}
      {p && (
        <form onSubmit={save} className="mt-6 space-y-4">
          <div className="flex items-center gap-4">
            <span className="inline-block rounded-full bg-rose-600/20 px-3 py-1 text-sm text-rose-300">Niveau: {p.level}</span>
            {p.handle && <a href={`/m/${p.handle}`} className="text-sm underline">Bekijk mijn openbare pagina</a>}
          </div>
          <label className="block">
            <span className="text-sm text-neutral-400">Naam</span>
            <input className={input} maxLength={50} value={p.name ?? ""} onChange={(e) => setP({ ...p, name: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-sm text-neutral-400">Gebruikersnaam</span>
            <input className={input} maxLength={20} placeholder="bijv. filmfan_23" value={p.handle ?? ""} onChange={(e) => setP({ ...p, handle: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-sm text-neutral-400">Over jou</span>
            <textarea className={input} rows={3} maxLength={300} value={p.bio ?? ""} onChange={(e) => setP({ ...p, bio: e.target.value })} />
          </label>
          <button disabled={saving} className="flex items-center gap-2 rounded bg-rose-600 px-6 py-2 font-bold hover:bg-rose-500 disabled:opacity-60">
            {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {saving ? "Opslaan…" : "Opslaan en verder"}
          </button>
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
        </form>
      )}
      {user && <button onClick={logout} className="mt-10 text-sm text-neutral-400 underline">Uitloggen</button>}
    </main>
  );
}
