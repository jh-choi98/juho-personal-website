import { defineCollection, z } from "astro:content";
import { loadLocalPosts, loadRemotePosts } from "./lib/content-loader";
import { site } from "./config/site";

const posts = defineCollection({
  loader: async () => {
    const localPosts = await loadLocalPosts("content", site.siteRepoUrl);
    const remotePosts = (
      await Promise.all(site.externalRepos.map(loadRemotePosts))
    ).flat();
    return [...localPosts, ...remotePosts].map((p) => ({
      id: `${p.category}/${p.slug}`,
      ...p,
    }));
  },
  schema: z.object({
    slug: z.string(),
    category: z.string(),
    source: z.enum(["local", "harness-patterns"]),
    title: z.string(),
    summary: z.string(),
    tags: z.array(z.string()),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().nullable(),
    readingTime: z.number(),
    body: z.string(),
    html: z.string(),
    headings: z.array(
      z.object({
        depth: z.number(),
        text: z.string(),
        slug: z.string(),
      })
    ),
    editUrl: z.string().url(),
  }),
});

export const collections = { posts };
