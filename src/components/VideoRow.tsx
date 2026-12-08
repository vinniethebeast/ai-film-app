import type { Video } from "@/lib/data";
import VideoCard from "./VideoCard";

export default function VideoRow({ title, videos }: { title: string; videos: Video[] }) {
  if (videos.length === 0) return null;
  return (
    <section className="mt-8">
      <h2 className="mb-3 px-4 text-lg font-bold md:px-8 md:text-xl">{title}</h2>
      <div className="flex gap-4 overflow-x-auto px-4 pb-4 md:px-8 [scrollbar-width:none]">
        {videos.map((v) => (
          <VideoCard key={v.id} video={v} />
        ))}
      </div>
    </section>
  );
}
