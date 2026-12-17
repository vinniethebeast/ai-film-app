"use client";

import Link from "next/link";
import TitleRow from "@/components/browse/TitleRow";
import { Grid } from "@/components/pages/BrowseView";
import { useCatalog, type Title } from "@/lib/catalog";
import { actions, useStore } from "@/lib/store";

export default function MijnLijst() {
  const s = useStore();
  const cat = useCatalog();
  const pairs = cat ? s.saved.map((id) => ({ id, t: cat.byVideo[id] })).filter((x): x is { id: string; t: Title } => Boolean(x.t)).reverse() : [];
  const saved = pairs.map((x) => x.t);
  const remove = (t: Title) => {
    const hit = pairs.find((x) => x.t.key === t.key);
    if (hit) actions.toggleSave(hit.id);
  };
  const followed = cat ? cat.all.filter((t) => t.makerHandle && s.following.includes(t.makerHandle)) : [];

  return (
    <main className="pb-20 pt-6 md:pt-8">
      <section className="mx-auto max-w-7xl px-4 md:px-8">
        <h1 className="text-3xl font-black md:text-4xl">My list</h1>
        {!cat ? (
          <Grid items={[]} loading />
        ) : saved.length ? (
          <Grid items={saved} onRemove={remove} removeLabel="Remove from My list" />
        ) : (
          <p className="mt-4 text-neutral-400">
            Nothing saved yet. Click <b>+ My list</b> on a film. <Link href="/" className="underline">Go to Home</Link>
          </p>
        )}
      </section>
      <TitleRow title="From creators you follow" items={followed} />
      {cat && s.following.length === 0 && (
        <p className="mx-auto mt-8 max-w-7xl px-4 text-neutral-400 md:px-8">
          You don’t follow anyone yet. Click <b>Follow</b> on a creator.
        </p>
      )}
    </main>
  );
}
