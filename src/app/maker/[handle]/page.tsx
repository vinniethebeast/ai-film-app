import { notFound } from "next/navigation";
import VideoCard from "@/components/VideoCard";
import { FollowButton } from "@/components/InteractionBar";
import { makers, getMaker, videosByMaker, formatViews } from "@/lib/data";

export function generateStaticParams() {
  return makers.map((m) => ({ handle: m.handle }));
}

export default async function MakerPage(props: PageProps<"/maker/[handle]">) {
  const { handle } = await props.params;
  const maker = getMaker(handle);
  if (!maker) notFound();
  const list = videosByMaker(handle);
  const totalViews = list.reduce((s, v) => s + v.views, 0);

  return (
    <main className="mx-auto max-w-7xl px-4 pb-16 pt-10 md:px-8">
      <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
        <div className="flex h-24 w-24 items-center justify-center rounded-full bg-rose-600 text-4xl font-black">
          {maker.name[0]}
        </div>
        <div>
          <h1 className="text-3xl font-black">
            {maker.name}
            {maker.verified && <span className="ml-2 text-xl text-rose-400" title="Geverifieerde maker">✓</span>}
          </h1>
          <p className="text-neutral-400">@{maker.handle}</p>
          <p className="mt-2 max-w-xl">{maker.bio}</p>
          <div className="mt-3"><FollowButton handle={maker.handle} /></div>
          <div className="mt-3 flex flex-wrap gap-2 text-sm">
            <span className="rounded-full bg-rose-600/20 px-3 py-1 text-rose-300">{maker.level}</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{maker.followers.toLocaleString("nl-NL")} volgers</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{list.length} films</span>
            <span className="rounded-full bg-neutral-800 px-3 py-1">{formatViews(totalViews)}</span>
          </div>
        </div>
      </div>
      <h2 className="mt-10 mb-4 text-xl font-bold">Films</h2>
      <div className="flex flex-wrap gap-6">
        {list.map((v) => (
          <VideoCard key={v.id} video={v} />
        ))}
      </div>
    </main>
  );
}
