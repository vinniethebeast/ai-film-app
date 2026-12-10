import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-4 pt-24 text-center">
      <p className="text-5xl">🎬</p>
      <h1 className="mt-4 text-2xl font-black">This page doesn&apos;t exist</h1>
      <p className="mt-2 text-neutral-400">The film may have been removed, or the link is wrong.</p>
      <div className="mt-6 flex justify-center gap-3">
        <Link href="/" className="rounded-md bg-[#C6FF3D] px-5 py-2.5 font-bold text-black hover:bg-white">Watch films</Link>
        <Link href="/studio" className="rounded-md bg-neutral-800 px-5 py-2.5 font-bold hover:bg-neutral-700">Create a video</Link>
      </div>
    </main>
  );
}
