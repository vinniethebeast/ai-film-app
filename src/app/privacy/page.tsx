import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Privacy · Seedreel" };

// Basis-privacyverklaring (AVG). Concept, later laten nakijken.
export default function Privacy() {
  const li = "list-disc space-y-1 pl-5";
  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-10 text-sm leading-relaxed text-neutral-300">
      <h1 className="text-3xl font-black text-white">Privacy statement</h1>
      <p className="mt-1 text-neutral-500">Version {TERMS_VERSION}</p>

      <h2 className="mt-8 text-lg font-bold text-white">What we collect</h2>
      <ul className={li}>
        <li>Account: email address, user name, profile details you add.</li>
        <li>What you do: films you make, ratings, reviews, follows, likes, shares.</li>
        <li>Studio: your prompts, uploaded photos and clips, generated images, voices and films.</li>
        <li>Proof of consent: when you accepted the terms or confirmed permission for a face, with the version and a hashed (unreadable) IP address.</li>
        <li>Basic usage statistics (pages, where visitors come from) without advertising trackers.</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold text-white">Why</h2>
      <ul className={li}>
        <li>To run Seedreel and your account (contract).</li>
        <li>To keep the platform safe and handle reports and legal claims (legitimate interest, legal obligation).</li>
        <li>To improve Seedreel with anonymous statistics (legitimate interest).</li>
      </ul>

      <h2 className="mt-8 text-lg font-bold text-white">Photos of faces</h2>
      <p>A photo you upload to make a character is checked automatically (age, famous person, explicit content) and turned into a portrait. It is only used for your films. Delete the character to stop using it; ask us to remove the stored files and we will.</p>

      <h2 className="mt-8 text-lg font-bold text-white">Who processes data for us</h2>
      <p>Supabase (database, login, storage), Vercel (hosting), fal.ai and the AI models it runs (image, video, voice and text generation). Some of them are outside the EU; they work under standard contractual clauses. We never sell your data.</p>

      <h2 className="mt-8 text-lg font-bold text-white">How long</h2>
      <p>As long as you have an account. Proof of consent and reports are kept up to 5 years for legal claims. Hashed IP addresses can’t be turned back into an IP.</p>

      <h2 className="mt-8 text-lg font-bold text-white">Your rights</h2>
      <p>You can ask to see, correct, export or delete your data, or object to its use: email <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. You can also complain to the Dutch Data Protection Authority (Autoriteit Persoonsgegevens).</p>

      <p className="mt-8">See also the <Link className="underline" href="/terms">terms of use</Link>.</p>
    </main>
  );
}
