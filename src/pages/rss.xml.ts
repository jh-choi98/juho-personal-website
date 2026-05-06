import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { site } from "../config/site";
import type { Post } from "../lib/types";

export async function GET(context: APIContext) {
  const all = await getCollection("posts");
  const posts = all
    .map((entry) => entry.data as unknown as Post)
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));

  return rss({
    title: site.name,
    description: site.tagline,
    site: context.site!,
    items: posts.map((p) => ({
      title: p.title,
      pubDate: new Date(p.publishedAt),
      description: p.summary,
      link: `/writing/${p.category}/${p.slug}`,
      content: p.html,
      categories: p.tags,
    })),
  });
}
