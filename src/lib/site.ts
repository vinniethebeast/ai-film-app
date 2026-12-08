// Vast webadres van Seedreel voor gedeelde links, profiellinks, het watermerk en link-previews.
// Eigen domein later? Zet NEXT_PUBLIC_SITE_URL in Vercel.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://seedreelai.vercel.app").replace(/\/+$/, "");
export const SITE_HOST = SITE_URL.replace(/^https?:\/\//, "");
