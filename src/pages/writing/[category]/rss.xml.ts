import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { site } from "../../../config/site";
import type { Post } from "../../../lib/types";

export async function getStaticPaths() {
  return Object.keys(site.categories).map((slug) => ({
    params: { category: slug },
  }));
}

export async function GET(context: APIContext) {
  const category = context.params.category as string;
  const meta = site.categories[category];

  const all = await getCollection("posts");
  const posts = all
    .map((entry) => entry.data as unknown as Post)
    .filter((p) => p.category === category)
    .sort((a, b) => +new Date(b.publishedAt) - +new Date(a.publishedAt));

  return rss({
    title: `${site.name} | ${meta.displayName}`,
    description: meta.description,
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
