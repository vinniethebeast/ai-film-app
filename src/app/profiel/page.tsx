"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getSupabase, supabaseConfigured } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import NotConfigured from "@/components/NotConfigured";
import { cleanHandle, type Socials } from "@/components/SocialLinks";

type Profile = { handle: string | null; name: string | null; bio: string | null; level: string; socials?: Socials | null };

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
      .from("profiles").select("*").eq("id", user.id).single()
      .then(({ data }: { data: Profile | null }) => setP(data ?? { handle: "", name: "", bio: "", level: "Rookie" }));
  }, [user, loading, router]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!p || !user) return;
    setSaving(true);
    setMsg(null);
    const socials = Object.fromEntries(Object.entries(p.socials ?? {}).map(([k, v]) => [k, cleanHandle(v ?? "")]).filter(([, v]) => v));
    const sb = getSupabase()!;
    const { error } = await sb
      .from("profiles")
      .update({ handle: p.handle?.toLowerCase() || null, name: p.name, bio: p.bio })
      .eq("id", user.id);
    // Studio-accounts apart opslaan, zodat het profiel altijd lukt.
    const social = p.socials !== undefined && !error ? (await sb.from("profiles").update({ socials }).eq("id", user.id)).error : null;
    if (!error && !social) {
      router.push("/");
      return;
    }
    setSaving(false);
    setMsg({
      ok: false,
      text: error
        ? error.code === "23505" ? "That username is taken." : error.code === "42501" ? "Your account is blocked." : "Username: 3-20 characters, only a-z, 0-9 and _."
        : "Profile saved, but your studio accounts couldn’t be saved yet. Try again later.",
    });
  }

  async function logout() {
    await getSupabase()!.auth.signOut();
    router.push("/");
  }

  const input = "w-full rounded bg-neutral-800 px-3 py-2 outline-none ring-rose-500 focus:ring-2";

  return (
    <main className="mx-auto max-w-lg px-4 pt-12 pb-16">
      <h1 className="text-3xl font-black">My profile</h1>
      {!supabaseConfigured && <div className="mt-6"><NotConfigured /></div>}
      {!p && supabaseConfigured && <p className="mt-6 text-neutral-400">Loading…</p>}
      {p && (
        <form onSubmit={save} className="mt-6 space-y-4">
          <div className="flex items-center gap-4">
            <span className="inline-block rounded-full bg-rose-600/20 px-3 py-1 text-sm text-rose-300">Level: {p.level}</span>
            {p.handle && <a href={`/m/${p.handle}`} className="text-sm underline">View my public page</a>}
          </div>
          <label className="block">
            <span className="text-sm text-neutral-400">Name</span>
            <input className={input} maxLength={50} value={p.name ?? ""} onChange={(e) => setP({ ...p, name: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-sm text-neutral-400">Username</span>
            <input className={input} maxLength={20} placeholder="e.g. filmfan_23" value={p.handle ?? ""} onChange={(e) => setP({ ...p, handle: e.target.value })} />
          </label>
          <label className="block">
            <span className="text-sm text-neutral-400">About you</span>
            <textarea className={input} rows={3} maxLength={300} value={p.bio ?? ""} onChange={(e) => setP({ ...p, bio: e.target.value })} />
          </label>
          <div>
            <span className="text-sm text-neutral-400">Studio accounts (where you post your films)</span>
            <div className="mt-1 grid gap-2">
              {(["tiktok", "instagram", "youtube"] as const).map((k) => (
                <input key={k} className={input} maxLength={60} placeholder={`${k === "tiktok" ? "TikTok" : k === "instagram" ? "Instagram" : "YouTube"} @handle`}
                  value={p.socials?.[k] ?? ""} onChange={(e) => setP({ ...p, socials: { ...(p.socials ?? {}), [k]: e.target.value } })} />
              ))}
            </div>
            <p className="mt-1 text-xs text-neutral-500">Tip: make a separate account just for your films. It shows on your profile and series, and in your share captions.</p>
          </div>
          <button disabled={saving} className="flex items-center gap-2 rounded bg-rose-600 px-6 py-2 font-bold hover:bg-rose-500 disabled:opacity-60">
            {saving && <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            {saving ? "Saving…" : "Save and continue"}
          </button>
          {msg && <p className={`text-sm ${msg.ok ? "text-emerald-400" : "text-rose-400"}`}>{msg.text}</p>}
        </form>
      )}
      {user && <button onClick={logout} className="mt-10 text-sm text-neutral-400 underline">Log out</button>}
    </main>
  );
}
