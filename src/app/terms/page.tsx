import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, TERMS_VERSION } from "@/lib/legal";

export const metadata: Metadata = { title: "Terms of use · Seedreel" };

// Gebruiksvoorwaarden. Concept, nog niet door een jurist nagekeken (doen bij de KvK-stap).
const S = ({ n, t, children }: { n: number; t: string; children: React.ReactNode }) => (
  <section className="mt-8">
    <h2 className="text-lg font-bold">{n}. {t}</h2>
    <div className="mt-2 space-y-2 text-sm leading-relaxed text-neutral-300">{children}</div>
  </section>
);

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-10">
      <h1 className="text-3xl font-black">Terms of use</h1>
      <p className="mt-1 text-sm text-neutral-500">Version {TERMS_VERSION}</p>
      <p className="mt-4 text-sm text-neutral-300">
        Seedreel is a platform where makers create AI films and series and viewers watch, rate and share them. By creating an account or using the Studio you agree to these terms. Please read them: as a maker you are responsible for what you make and upload.
      </p>

      <S n={1} t="Who can use Seedreel">
        <p>You need an account to rate, follow or make films. You must be at least 16 to create an account and at least 18 to use the Studio. One person, one account; you keep your login private.</p>
      </S>

      <S n={2} t="You are responsible for your content">
        <p>Everything you upload, type or generate on Seedreel (photos, prompts, scripts, voices, films, reviews) is your content and your responsibility. Seedreel only hosts it and does not check it in advance.</p>
        <p>By uploading or publishing you promise that:</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>you own the content or have all rights and permissions needed to use it this way;</li>
          <li>for every real person whose face, body or voice you upload or recreate, it is you, or that person is 18 or older and gave you clear permission to use their likeness in AI films that are shown publicly; you can show that permission if asked;</li>
          <li>you do not use children, famous people or public figures as characters, and you do not imitate real people in a misleading way;</li>
          <li>your content does not break the law or the rights of others (privacy, portrait rights, copyright, trademarks, defamation).</li>
        </ul>
      </S>

      <S n={3} t="Not allowed">
        <ul className="list-disc space-y-1 pl-5">
          <li>sexual or nude content of any kind, and anything sexual involving minors (we report this to the authorities);</li>
          <li>deepfakes meant to deceive, humiliate or harm a real person, or to spread disinformation;</li>
          <li>hate, harassment, threats, glorifying violence or terrorism;</li>
          <li>copyrighted characters, music, footage or brands you have no rights to;</li>
          <li>spam, fake accounts, bots or buying views, ratings or followers;</li>
          <li>trying to get around the safety checks of the Studio.</li>
        </ul>
      </S>

      <S n={4} t="Warnings and blocking">
        <p>Romantic, sensual or suggestive scenes like in regular films are allowed. Abuse is not. The Studio checks prompts and photos automatically, and we act on reports.</p>
        <ul className="list-disc space-y-1 pl-5">
          <li>1st time: a warning.</li>
          <li>2nd time: an official warning.</li>
          <li>3rd time: your account is blocked.</li>
          <li>Blocked at once, without warnings: anything sexual involving minors, sexual or nude content made with a real person’s face, and sexual violence. We may report this to the police.</li>
          <li>Characters made from an uploaded photo can never appear in sexual, nude, undressing, lingerie or erotic scenes, even with the person’s permission. Every shot with such a character is checked, before and after it is made. We keep evidence (prompt, images, time) of blocked attempts.</li>
        </ul>
        <p>Warnings count for 12 months. If you think a warning or block is wrong, email us: a person looks at it again and can undo it.</p>
      </S>

      <S n={5} t="AI content">
        <p>Films on Seedreel are made with AI and are labelled as such. AI output can be unpredictable; you check your film before you publish it. Don’t remove AI labels or watermarks when you share films elsewhere.</p>
      </S>

      <S n={6} t="Indemnity">
        <p>If someone holds Seedreel responsible because of content you uploaded or made, or because you broke these terms, you will compensate Seedreel for the resulting damage and reasonable costs (including legal costs), and you will help us deal with the claim.</p>
      </S>

      <S n={7} t="Licence to show your films">
        <p>You keep the rights to your films. You give Seedreel a free, non-exclusive licence to store, show and share them on Seedreel and to promote Seedreel with short clips on social media (with credit to you). This ends when you delete the film, except for copies already shared or kept for legal reasons.</p>
      </S>

      <S n={8} t="Reporting and removal">
        <p>Anyone can report a film with the <b>Report</b> button under it, or by email to <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. We look at reports as fast as we can. Films that seem to involve a minor or intimate images of a real person go offline right away while we check.</p>
        <p>We may remove content, hide it or block accounts that break these terms or the law, and we tell the maker why. If you think we got it wrong, email us and we will look again. Repeat offenders lose their account.</p>
      </S>

      <S n={9} t="Costs">
        <p>Making films in the Studio uses paid AI services. Each action shows its price before you start. Prices include a studio fee for Seedreel. Generated results are not refunded because the AI cost has already been made, unless something went wrong on our side.</p>
      </S>

      <S n={10} t="Liability">
        <p>Seedreel is offered as it is. We do our best to keep it online and safe, but we can’t promise it is always available or free of errors. As far as the law allows, Seedreel is not liable for indirect damage, lost films or content uploaded by others. Nothing in these terms limits rights you have as a consumer by law.</p>
      </S>

      <S n={11} t="Changes and law">
        <p>We may update these terms; we will ask you to accept a new version before you use the Studio again. Dutch law applies.</p>
        <p>Questions: <a className="underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. See also our <Link className="underline" href="/privacy">privacy statement</Link>.</p>
      </S>
    </main>
  );
}
