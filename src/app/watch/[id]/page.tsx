import Link from "next/link";
import { notFound } from "next/navigation";
import VideoRow from "@/components/VideoRow";
import { videos, getVideo, getMaker, formatViews, formatAge, videoSrc, posterSrc } from "@/lib/data";

export function generateStaticParams() {
  return videos.map((v) => ({ id: v.id }));
}

export default async function WatchPage(props: PageProps<"/watch/[id]">) {
  const { id } = await props.params;
  const video = getVideo(id);
  if (!video) notFound();
  const maker = getMaker(video.maker);
  const related = videos.filter((v) => v.id !== video.id && (v.theme === video.theme || v.maker === video.maker));

  return (
    <main className="pb-16">
      <div className="mx-auto max-w-5xl px-4 pt-6 md:px-8">
        <video
          src={videoSrc(video)}
          poster={posterSrc(video)}
          controls
          autoPlay
          playsInline
          className="aspect-video w-full rounded-lg bg-black"
        />
        <h1 className="mt-4 text-2xl font-bold md:text-3xl">{video.title}</h1>
        <p className="mt-1 text-sm text-neutral-400">
          {formatViews(video.views)} · {formatAge(video.uploadedDaysAgo)} · {video.theme}
        </p>

        <div className="mt-4 flex items-center justify-between gap-4 rounded-lg bg-neutral-900 p-4">
          <Link href={`/maker/${video.maker}`} className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-600 text-lg font-bold">
              {maker?.name[0]}
            </div>
            <div>
              <p className="font-semibold">
                {maker?.name}
                {maker?.verified && <span className="ml-1 text-rose-400">✓</span>}
              </p>
              <p className="text-xs text-neutral-400">{maker?.level} · {maker?.followers.toLocaleString("nl-NL")} volgers</p>
            </div>
          </Link>
          <div className="flex gap-2 text-sm">
            <button disabled title="Komt binnenkort" className="rounded-full bg-neutral-800 px-4 py-2 opacity-60">👍</button>
            <button disabled title="Komt binnenkort" className="rounded-full bg-neutral-800 px-4 py-2 opacity-60">👎</button>
            <button disabled title="Komt binnenkort" className="rounded-full bg-neutral-800 px-4 py-2 opacity-60">Volgen</button>
          </div>
        </div>

        <div className="mt-4 rounded-lg bg-neutral-900 p-4 text-sm">
          <p>{video.description}</p>
          <p className="mt-3 text-neutral-400">
            <span className="font-semibold text-neutral-300">Gemaakt met:</span> {video.model}
          </p>
          <p className="mt-1 text-neutral-400">
            <span className="font-semibold text-neutral-300">Prompt:</span> <em>{video.prompt}</em>
          </p>
        </div>
      </div>
      <VideoRow title="Meer zoals dit" videos={related} />
    </main>
  );
}
