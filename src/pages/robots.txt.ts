import { site } from "../config/site";

export async function GET() {
  const body = `User-agent: *\nAllow: /\nSitemap: ${site.siteUrl}/sitemap-index.xml\n`;
  return new Response(body, {
    headers: { "Content-Type": "text/plain" },
  });
}
