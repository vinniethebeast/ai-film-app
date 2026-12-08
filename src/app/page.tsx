import Link from "next/link";
import VideoRow from "@/components/VideoRow";
import CommunityRow from "@/components/CommunityRow";
import FollowingRow from "@/components/FollowingRow";
import FilmOfTheDay from "@/components/FilmOfTheDay";
import ChallengeBanner from "@/components/ChallengeBanner";
import { videos, themes, getMaker, formatViews, videoSrc, posterSrc } from "@/lib/data";

export default function Home() {
  const trending = [...videos].sort((a, b) => b.views - a.views);
  const nieuw = [...videos].sort((a, b) => a.uploadedDaysAgo - b.uploadedDaysAgo);
  const featured = trending[0];
  const maker = getMaker(featured.maker);

  return (
    <main className="pb-16">
      <section className="relative h-[60vh] min-h-[380px] w-full overflow-hidden">
        <video
          src={videoSrc(featured)}
          poster={posterSrc(featured)}
          autoPlay
          muted
          loop
          playsInline
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-neutral-950 via-transparent to-transparent" />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-12 md:px-8">
          <p className="text-sm font-semibold uppercase tracking-widest text-rose-400">#1 trending</p>
          <h1 className="mt-2 text-4xl font-black md:text-6xl">{featured.title}</h1>
          <p className="mt-3 max-w-lg text-neutral-200">{featured.description}</p>
          <p className="mt-2 text-sm text-neutral-400">
            by {maker?.name} · {formatViews(featured.views)}
          </p>
          <div className="mt-5 flex gap-3">
            <Link href={`/watch/${featured.id}`} className="rounded bg-white px-6 py-2 font-bold text-black hover:bg-neutral-200">
              ▶ Play
            </Link>
            <Link href={`/maker/${featured.maker}`} className="rounded bg-neutral-500/50 px-6 py-2 font-bold hover:bg-neutral-500/70">
              About the creator
            </Link>
          </div>
        </div>
      </section>

      <ChallengeBanner />
      <FilmOfTheDay />
      <FollowingRow />
      <CommunityRow />
      <VideoRow title="Trending" videos={trending} />
      <VideoRow title="New" videos={nieuw} />
      {themes.map((t) => (
        <VideoRow key={t} title={t} videos={videos.filter((v) => v.theme === t)} />
      ))}
    </main>
  );
}
