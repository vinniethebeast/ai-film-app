"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";
import { useUser } from "@/lib/supabase/useUser";
import FeaturedList from "@/components/FeaturedList";
import AwardPicker from "@/components/AwardPicker";
import ChallengeAdmin from "@/components/ChallengeAdmin";
import ModerationPanel from "@/components/ModerationPanel";
import PostPlan from "@/components/PostPlan";
import UploadReview from "@/components/UploadReview";
import SocialAccounts from "@/components/SocialAccounts";
import BuyCredits from "@/components/BuyCredits";
import { useWaitlist } from "@/components/CreatorsPitch";
import DirectorRulesAdmin from "@/components/DirectorRulesAdmin";

// Groei-overzicht voor de beheerder: aanmeldingen, bronnen, bezoekers, shares.
const ADMIN = "7422ca1f-696f-46e9-a5e7-2cefc8f4e686";

type Ev = { created_at: string; type: string; anon_id: string | null; ref: string | null; by_handle: string | null; platform: string | null; target?: string | null; path?: string | null };
type Prof = { created_at: string; ref: string | null; ref_by: string | null };

const day = (d: string) => d.slice(0, 10);
const tally = (xs: (string | null)[]) => {
  const m = new Map<string, number>();
  xs.forEach((x) => m.set(x || "direct", (m.get(x || "direct") ?? 0) + 1));
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
};

export default function Groei() {
  const { user, loading } = useUser();
  const [ev, setEv] = useState<Ev[]>([]);
  const [prof, setProf] = useState<Prof[]>([]);
  const [views, setViews] = useState(0);
  const [err, setErr] = useState("");
  const [now, setNow] = useState(0);
  const waitlist = useWaitlist();

  useEffect(() => {
    if (user?.id !== ADMIN) return;
    const sb = getSupabase()!;
    (async () => {
      const t = Date.now();
      setNow(t);
      const since = new Date(t - 30 * 864e5).toISOString();
      const [e, p, v] = await Promise.all([
        sb.from("events").select("created_at,type,anon_id,ref,by_handle,platform,target,path").gte("created_at", since).order("created_at", { ascending: false }).limit(10000),
        sb.from("profiles").select("created_at,ref,ref_by").order("created_at", { ascending: false }).limit(10000),
        sb.from("videos").select("views").eq("status", "klaar"),
      ]);
      if (e.error) setErr("Run supabase/11_groei.sql first.");
      setEv((e.data ?? []) as Ev[]);
      setProf((p.data ?? []) as Prof[]);
      setViews((v.data ?? []).reduce((s, x) => s + (x.views as number), 0));
    })();
  }, [user]);

  if (loading) return null;
  if (user?.id !== ADMIN || !now) return <main className="p-10 text-center text-neutral-400">Not available.</main>;

  const days = Array.from({ length: 14 }, (_, i) => day(new Date(now - (13 - i) * 864e5).toISOString()));
  const visits = ev.filter((x) => x.type === "visit");
  const visitorsPerDay = days.map((d) => new Set(visits.filter((x) => day(x.created_at) === d).map((x) => x.anon_id)).size);
  const signupsPerDay = days.map((d) => prof.filter((x) => day(x.created_at) === d).length);
  const max = Math.max(1, ...visitorsPerDay, ...signupsPerDay);
  const week = now - 7 * 864e5;
  const visitors7 = new Set(visits.filter((x) => +new Date(x.created_at) > week).map((x) => x.anon_id)).size;
  const signups7 = prof.filter((x) => +new Date(x.created_at) > week).length;
  const shares = ev.filter((x) => x.type === "share");
  // Trechter: eerste bron per bezoeker (anon_id), wie daarvan een film keek, en nieuwe accounts per bron.
  const since30 = now - 30 * 864e5;
  const srcOf = new Map<string, string>();
  [...visits].reverse().forEach((x) => x.anon_id && !srcOf.has(x.anon_id) && srcOf.set(x.anon_id, x.ref || "direct"));
  const watchers = new Set(ev.filter((x) => x.type === "watch").map((x) => x.anon_id));
  const fm = new Map<string, { ref: string; visitors: number; watched: number; accounts: number }>();
  const row = (r: string) => fm.get(r) ?? (fm.set(r, { ref: r, visitors: 0, watched: 0, accounts: 0 }), fm.get(r)!);
  srcOf.forEach((r, a) => {
    const f = row(r);
    f.visitors++;
    if (watchers.has(a)) f.watched++;
  });
  prof.filter((x) => +new Date(x.created_at) > since30).forEach((x) => row(x.ref || "direct").accounts++);
  const funnel = [...fm.values()].sort((a, b) => b.visitors - a.visitors);

  return (
    <main className="mx-auto max-w-6xl px-4 pb-16 pt-8 md:px-8">
      <h1 className="text-3xl font-black">Growth</h1>
      {err && <p className="mt-3 rounded bg-amber-500/10 p-3 text-sm text-amber-200">{err}</p>}
      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-6">
        <Tile label="Accounts" value={prof.length} />
        <Tile label="New accounts (7d)" value={signups7} />
        <Tile label="Visitors (7d)" value={visitors7} />
        <Tile label="Shares (30d)" value={shares.length} />
        <Tile label="Film views (all)" value={views} />
        <Tile label="Creator waitlist" value={new Set(waitlist.map((w) => w.user_id)).size} />
        <Tile label="End-screen → Create (7d)" value={ev.filter((x) => x.type === "end_cta" && +new Date(x.created_at) > week).length} />
        <Tile label="Embed views (7d)" value={ev.filter((x) => x.type === "embed" && +new Date(x.created_at) > week).length} />
        <Tile label="End-screen → Rate (7d)" value={ev.filter((x) => x.type === "end_rate" && +new Date(x.created_at) > week).length} />
        <Tile label="End-screen → Watch next (7d)" value={ev.filter((x) => x.type === "end_next" && +new Date(x.created_at) > week).length} />
      </div>

      <UploadReview />
      {(() => {
        const errs = ev.filter((x) => x.type === "error" && +new Date(x.created_at) > week);
        if (!errs.length) return null;
        return (
          <section className="mt-8 rounded-xl border border-rose-500/40 bg-rose-600/5 p-4">
            <h2 className="text-lg font-bold">⚠️ Site errors (7 days): {errs.length}</h2>
            <p className="text-xs text-neutral-500">Visitors who hit an error page. Claude checks these on each build run.</p>
            <ul className="mt-2 space-y-1 text-sm">
              {errs.slice(0, 10).map((x, i) => (
                <li key={i} className="text-neutral-300"><span className="text-neutral-500">{x.created_at.slice(5, 16).replace("T", " ")}</span> {x.path} · {x.target}</li>
              ))}
            </ul>
          </section>
        );
      })()}
      {(() => {
        // Waar staat Seedreel ingesloten? (websites met de </> Embed-code)
        const n: Record<string, number> = {};
        ev.filter((x) => x.type === "embed").forEach((x) => (n[x.ref || "(unknown)"] = (n[x.ref || "(unknown)"] ?? 0) + 1));
        const top = Object.entries(n).sort((a, b) => b[1] - a[1]).slice(0, 10);
        if (!top.length) return null;
        return (
          <section className="mt-8 rounded-lg bg-neutral-900 p-4">
            <h2 className="font-bold">Embedded on</h2>
            <ul className="mt-2 space-y-1 text-sm">
              {top.map(([site, c]) => <li key={site} className="flex justify-between text-neutral-300"><span>{site}</span><span className="tabular-nums text-neutral-500">{c} views</span></li>)}
            </ul>
          </section>
        );
      })()}
      <SocialAccounts />
      <div className="mt-8"><BuyCredits back="/groei" /></div>
      <PostPlan />

      <section className="mt-8 rounded-lg bg-neutral-900 p-5">
        <h2 className="font-bold">Last 14 days <span className="text-sm font-normal text-neutral-400">· <span className="text-sky-400">visitors</span> · <span className="text-rose-400">sign-ups</span></span></h2>
        <div className="mt-4 flex h-40 items-end gap-1">
          {days.map((d, i) => (
            <div key={d} className="flex flex-1 items-end gap-0.5" title={`${d}: ${visitorsPerDay[i]} visitors, ${signupsPerDay[i]} sign-ups`}>
              <div className="flex-1 rounded-t bg-sky-500" style={{ height: `${(visitorsPerDay[i] / max) * 100}%` }} />
              <div className="flex-1 rounded-t bg-rose-500" style={{ height: `${(signupsPerDay[i] / max) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="mt-1 flex justify-between text-xs text-neutral-500"><span>{days[0]}</span><span>{days[13]}</span></div>
      </section>

      <section className="mt-6 rounded-lg bg-neutral-900 p-5">
        <h2 className="font-bold">Funnel per platform <span className="text-sm font-normal text-neutral-400">· 30 days · visitors → watched a film → account</span></h2>
        {funnel.length === 0 ? (
          <p className="mt-2 text-sm text-neutral-500">No data yet.</p>
        ) : (
          <table className="mt-3 w-full text-sm">
            <thead className="text-left text-xs text-neutral-400">
              <tr><th className="py-1 font-normal">Source</th><th className="font-normal">Visitors</th><th className="font-normal">Watched</th><th className="font-normal">Accounts</th></tr>
            </thead>
            <tbody>
              {funnel.slice(0, 10).map((f) => (
                <tr key={f.ref} className="border-t border-neutral-800">
                  <td className="py-1.5">{f.ref}</td>
                  <td>{f.visitors}</td>
                  <td>{f.watched} <span className="text-xs text-neutral-500">{pct(f.watched, f.visitors)}</span></td>
                  <td>{f.accounts} <span className="text-xs text-neutral-500">{pct(f.accounts, f.visitors)}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <div className="mt-6 grid gap-6 md:grid-cols-3">
        <List title="Where visitors come from" rows={tally(visits.map((x) => x.ref))} />
        <List title="Where accounts come from" rows={tally(prof.map((x) => x.ref))} />
        <List title="Shares per platform" rows={tally(shares.map((x) => x.platform))} />
        <List title="Makers bringing visitors" rows={tally(visits.filter((x) => x.by_handle).map((x) => "@" + x.by_handle))} />
        <List title="Makers bringing accounts" rows={tally(prof.filter((x) => x.ref_by).map((x) => "@" + x.ref_by))} />
      </div>
      <DirectorRulesAdmin />
      <ModerationPanel />
      <ChallengeAdmin />
      <AwardPicker />
      <FeaturedList />
    </main>
  );
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : "");

function Tile({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-neutral-900 p-4">
      <p className="text-xs text-neutral-400">{label}</p>
      <p className="text-2xl font-black">{value.toLocaleString("en-US")}</p>
    </div>
  );
}

function List({ title, rows }: { title: string; rows: [string, number][] }) {
  return (
    <section className="rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-sm text-neutral-500">No data yet.</p>
      ) : (
        <ul className="mt-2 space-y-1 text-sm">
          {rows.slice(0, 10).map(([k, n]) => (
            <li key={k} className="flex justify-between"><span className="truncate">{k}</span><b>{n}</b></li>
          ))}
        </ul>
      )}
    </section>
  );
}
