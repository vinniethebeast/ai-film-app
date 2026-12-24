import { SITE_URL } from "@/lib/site";

// Zoeken op Seedreel vanuit de adresbalk van de browser (OpenSearch).
export function GET() {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/">
  <ShortName>Seedreel</ShortName>
  <Description>Search AI films, series and creators on Seedreel</Description>
  <InputEncoding>UTF-8</InputEncoding>
  <Image width="192" height="192" type="image/png">${SITE_URL}/icons/icon-192.png</Image>
  <Url type="text/html" method="get" template="${SITE_URL}/search?q={searchTerms}"/>
  <moz:SearchForm xmlns:moz="http://www.mozilla.org/2006/browser/search/">${SITE_URL}/search</moz:SearchForm>
</OpenSearchDescription>`;
  return new Response(xml, { headers: { "Content-Type": "application/opensearchdescription+xml; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
