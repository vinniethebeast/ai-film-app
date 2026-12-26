"use client";

import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase/client";

// Beheer: eerste uploads van nieuwe makers goedkeuren of afwijzen (na 2 goedkeuringen gaan ze direct online).
type Up = { id: string; title: string; description: string | null; theme: string; model: string; video_url: string | null; created_at: string; profiles: { handle: string | null; name: string | null } | null };

async function call(method: "GET" | "POST", body?: unknown) {
  const { data } = (await getSupabase()?.auth.getSession()) ?? { data: { session: null } };
  return fetch("/api/uploads", {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.session?.access_token}` },
    body: body ? JSON.stringify(body) : undefined,
  }).then((r) => r.json());
}

export default function UploadReview() {
  const [list, setList] = useState<Up[] | null>(null);
  useEffect(() => {
    call("GET").then((r) => setList(r.uploads ?? []));
  }, []);
  const decide = async (id: string, ok: boolean) => {
    setList((l) => (l ?? []).filter((x) => x.id !== id));
    await call("POST", { id, ok });
  };
  if (!list) return null;
  return (
    <section className="mt-8 rounded-lg bg-neutral-900 p-5">
      <h2 className="font-bold">Uploads to review <span className="text-sm font-normal text-neutral-400">· new creators, first 2 videos</span></h2>
      {!list.length && <p className="mt-2 text-sm text-neutral-500">Nothing to review.</p>}
      <ul className="mt-3 space-y-3">
        {list.map((u) => (
          <li key={u.id} className="flex flex-wrap gap-4 rounded-lg bg-neutral-800 p-3">
            {u.video_url && <video playsInline src={u.video_url} controls preload="metadata" className="aspect-video w-72 rounded bg-black" />}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{u.title}</p>
              <p className="text-xs text-neutral-400">
                {u.profiles?.name || (u.profiles?.handle ? `@${u.profiles.handle}` : "user")} · {u.theme} · {u.model.replace("upload:", "")} · {new Date(u.created_at).toLocaleString("en-GB")}
              </p>
              {u.description && <p className="mt-1 text-sm text-neutral-300">{u.description}</p>}
              <div className="mt-3 flex gap-2">
                <button onClick={() => decide(u.id, true)} className="rounded bg-[#C6FF3D] px-4 py-1.5 text-sm font-bold text-black">Approve</button>
                <button onClick={() => decide(u.id, false)} className="rounded bg-neutral-700 px-4 py-1.5 text-sm font-semibold">Reject</button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
