import HomeBrowse from "@/components/pages/HomeBrowse";
import { SITE_URL } from "@/lib/site";

// Merk en socials voor Google (kennisvenster / sitelinks).
const LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      name: "Seedreel",
      url: SITE_URL,
      potentialAction: { "@type": "SearchAction", target: { "@type": "EntryPoint", urlTemplate: `${SITE_URL}/search?q={search_term_string}` }, "query-input": "required name=search_term_string" },
    },
    {
      "@type": "Organization",
      name: "Seedreel",
      url: SITE_URL,
      logo: `${SITE_URL}/icon.svg`,
      sameAs: ["https://www.tiktok.com/@seedreel.ai", "https://www.instagram.com/seedreel.ai", "https://www.youtube.com/@seedreel.ai"],
    },
  ],
};

export default function Home() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(LD).replace(/</g, "\\u003c") }} />
      <HomeBrowse />
    </>
  );
}
