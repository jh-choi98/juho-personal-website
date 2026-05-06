import { promises as fs, rmSync } from "fs";
import path from "path";
import os from "os";
import crypto from "crypto";
import { simpleGit } from "simple-git";
import { unified } from "unified";
import remarkParse from "remark-parse";
import remarkGfm from "remark-gfm";
import remarkRehype from "remark-rehype";
import rehypeSlug from "rehype-slug";
import rehypeAutolinkHeadings from "rehype-autolink-headings";
import rehypeExternalLinks from "rehype-external-links";
import rehypeSanitize, { defaultSchema } from "rehype-sanitize";
import rehypeStringify from "rehype-stringify";
import type { ExternalRepo, Heading, Post } from "./types";
import {
  parseFrontmatter,
  rewriteImage,
  rewriteInternalLink,
  extractH1,
  extractFirstBlockquote,
  extractFirstParagraph,
} from "./parse-markdown";
import { extractGitDates } from "./git-meta";

// --- Markdown → HTML pipeline ---------------------------------------------
// ADR-019: raw HTML disabled, link scheme allowlist [http, https, mailto, tel].
const sanitizeSchema = {
  ...defaultSchema,
  // Don't prefix heading ids. Autolink hrefs use raw slugs, so prefixing
  // would break in-page anchor scroll (ToC clicks).
  clobberPrefix: "",
  protocols: {
    ...(defaultSchema.protocols ?? {}),
    href: ["http", "https", "mailto", "tel"],
  },
};

const markdownProcessor = unified()
  .use(remarkParse)
  .use(remarkGfm)
  .use(remarkRehype, { allowDangerousHtml: false })
  .use(rehypeSlug)
  .use(rehypeAutolinkHeadings, { behavior: "wrap" })
  .use(rehypeExternalLinks, {
    target: "_blank",
    rel: ["noopener", "noreferrer"],
  })
  .use(rehypeSanitize, sanitizeSchema)
  .use(rehypeStringify);

export async function markdownToHtml(body: string): Promise<string> {
  const file = await markdownProcessor.process(body);
  return String(file);
}

export type NormalizeInput = {
  path: string;
  slug: string;
  category: string;
  source: "local" | "harness-patterns";
  frontmatter: Record<string, unknown>;
  body: string;
};

export type NormalizeDefaults = {
  defaultTags: string[];
};

export type GitMeta = {
  firstCommit: Date;
  lastCommit: Date;
};

function toDate(value: unknown): Date | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const d = new Date(value);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

export function normalizePost(
  input: NormalizeInput,
  defaults: NormalizeDefaults,
  gitMeta: GitMeta | null
): Post {
  const fm = input.frontmatter;

  const fmTitle = typeof fm.title === "string" ? fm.title : null;
  const title = fmTitle ?? extractH1(input.body);
  if (!title) {
    throw new Error("Post missing title: " + input.path);
  }

  const fmDesc = typeof fm.description === "string" ? fm.description : null;
  let summary: string;
  if (fmDesc !== null) {
    summary = fmDesc;
  } else {
    const bq = extractFirstBlockquote(input.body);
    summary = bq ?? extractFirstParagraph(input.body, 80);
  }

  const fmDate = toDate(fm.date);
  let publishedAt: Date;
  if (fmDate) {
    publishedAt = fmDate;
  } else if (gitMeta) {
    publishedAt = new Date(gitMeta.firstCommit);
  } else {
    throw new Error("Post missing publishedAt: " + input.path);
  }

  const fmUpdated = toDate(fm.updated);
  let updatedAt: Date | null;
  if (fmUpdated) {
    updatedAt = fmUpdated;
  } else if (gitMeta) {
    updatedAt = new Date(gitMeta.lastCommit);
  } else {
    updatedAt = null;
  }
  if (updatedAt && updatedAt.getTime() === publishedAt.getTime()) {
    updatedAt = null;
  }

  const fmTags: string[] = Array.isArray(fm.tags)
    ? (fm.tags as unknown[]).filter((t): t is string => typeof t === "string")
    : [];
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const t of [...fmTags, ...defaults.defaultTags]) {
    if (!seen.has(t)) {
      seen.add(t);
      tags.push(t);
    }
  }

  const trimmedBody = input.body.trim();
  const words = trimmedBody === "" ? 0 : trimmedBody.split(/\s+/).length;
  const readingTime = Math.max(1, Math.ceil(words / 200));

  return {
    slug: input.slug,
    category: input.category,
    source: input.source,
    title,
    summary,
    tags,
    publishedAt,
    updatedAt,
    readingTime,
    body: input.body,
    html: "",
    headings: [],
    editUrl: "",
  };
}

function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function extractH2Headings(body: string): Heading[] {
  const out: Heading[] = [];
  for (const line of body.split("\n")) {
    const m = line.match(/^##\s+(.*)$/);
    if (m) {
      const text = m[1].trim();
      out.push({ depth: 2, text, slug: slugify(text) });
    }
  }
  return out;
}

function parseRepoUrl(url: string): {
  owner: string;
  name: string;
  slug: string;
} {
  const cleaned = url.replace(/\.git$/i, "").replace(/\/+$/, "");
  const parts = cleaned.split("/");
  const name = parts[parts.length - 1];
  const owner = parts[parts.length - 2];
  return { owner, name, slug: `${owner}-${name}` };
}

async function listMarkdownFilesRecursive(dir: string): Promise<string[]> {
  const out: string[] = [];
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const e of entries) {
    if (e.name === ".git") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) {
      out.push(...(await listMarkdownFilesRecursive(full)));
    } else if (e.isFile() && e.name.toLowerCase().endsWith(".md")) {
      out.push(full);
    }
  }
  return out;
}

export async function loadLocalPosts(
  rootDir: string,
  siteRepoUrl: string
): Promise<Post[]> {
  const repoRoot = process.cwd();
  const absRoot = path.isAbsolute(rootDir)
    ? rootDir
    : path.join(repoRoot, rootDir);
  const posts: Post[] = [];

  let dirEntries;
  try {
    dirEntries = await fs.readdir(absRoot, { withFileTypes: true });
  } catch {
    return posts;
  }

  const categories = dirEntries
    .filter((d) => d.isDirectory())
    .map((d) => d.name);

  for (const category of categories) {
    const catDir = path.join(absRoot, category);
    const files = (await fs.readdir(catDir, { withFileTypes: true }))
      .filter((e) => e.isFile() && e.name.toLowerCase().endsWith(".md"))
      .map((e) => e.name);

    for (const file of files) {
      const absPath = path.join(catDir, file);
      const raw = await fs.readFile(absPath, "utf8");
      const { data, body } = parseFrontmatter(raw);
      if (data.draft === true) continue;

      const slug = file.replace(/\.md$/i, "");
      const gitMeta = await extractGitDates(absPath, repoRoot);
      const post = normalizePost(
        {
          path: absPath,
          slug,
          category,
          source: "local",
          frontmatter: data,
          body,
        },
        { defaultTags: [] },
        gitMeta
      );
      const relUrl = [rootDir, category, file].join("/").replace(/\\/g, "/");
      post.editUrl = `${siteRepoUrl}/edit/main/${relUrl}`;
      post.headings = extractH2Headings(body);
      post.html = await markdownToHtml(post.body);
      posts.push(post);
    }
  }

  return posts;
}

const IMAGE_RE = /(!\[[^\]]*\]\()([^)]+)(\))/g;
const LINK_RE = /(?<!!)\[([^\]]*)\]\(([^)]+)\)/g;

export async function loadRemotePosts(repo: ExternalRepo): Promise<Post[]> {
  const { owner, name, slug: repoSlug } = parseRepoUrl(repo.url);
  const tmpDir = path.join(
    os.tmpdir(),
    `clone-${repoSlug}-${crypto.randomBytes(6).toString("hex")}`
  );

  try {
    await simpleGit().clone(repo.url, tmpDir);

    const allFiles = await listMarkdownFilesRecursive(tmpDir);
    const targetFiles = allFiles.filter((p) => {
      const base = path.basename(p);
      if (base.startsWith("_")) return false;
      const first = base.charAt(0);
      return first >= "a" && first <= "z";
    });

    const posts: Post[] = [];

    for (const absPath of targetFiles) {
      const raw = await fs.readFile(absPath, "utf8");
      const { data, body: rawBody } = parseFrontmatter(raw);
      if (data.draft === true) continue;

      const relPath = path.relative(tmpDir, absPath);
      const relPathPosix = relPath.split(path.sep).join("/");
      const dirOfSource = path.posix.dirname(relPathPosix);

      let body = rawBody;

      const imageMatches = [...body.matchAll(IMAGE_RE)];
      const replacements: Array<{ from: string; to: string }> = [];
      for (const m of imageMatches) {
        const [full, pre, src, suf] = m;
        const result = rewriteImage(src, {
          repoUrl: repo.url,
          sourcePath: relPathPosix,
        });
        if (result.refused) {
          throw new Error(`SVG image refused: ${src} in ${relPathPosix}`);
        }
        if (/^https?:\/\//i.test(src)) continue;

        const cleanSrc = src.replace(/^\.\//, "");
        const dirSegment =
          dirOfSource === "." || dirOfSource === "" ? "" : `${dirOfSource}/`;
        const rawUrl = `https://raw.githubusercontent.com/${owner}/${name}/main/${dirSegment}${cleanSrc}`;
        const flatName = path.posix.basename(cleanSrc);
        const outDir = path.join(process.cwd(), "public", "img", repoSlug);
        await fs.mkdir(outDir, { recursive: true });
        const outPath = path.join(outDir, flatName);

        const res = await fetch(rawUrl);
        if (!res.ok) {
          throw new Error(
            `Failed to fetch image ${rawUrl}: ${res.status} ${res.statusText}`
          );
        }
        const buf = Buffer.from(await res.arrayBuffer());
        await fs.writeFile(outPath, buf);

        replacements.push({ from: full, to: `${pre}${result.src}${suf}` });
      }
      for (const { from, to } of replacements) {
        body = body.split(from).join(to);
      }

      body = body.replace(LINK_RE, (_match, text, href) => {
        const newHref = rewriteInternalLink(href, {
          sourceCategory: repo.category,
        });
        return `[${text}](${newHref})`;
      });

      const filename = path.basename(absPath);
      const slugName = filename.replace(/\.md$/i, "");
      const gitMeta = await extractGitDates(absPath, tmpDir);

      const post = normalizePost(
        {
          path: absPath,
          slug: slugName,
          category: repo.category,
          source: "harness-patterns",
          frontmatter: data,
          body,
        },
        { defaultTags: repo.defaultTags },
        gitMeta
      );
      post.editUrl = `${repo.url}/edit/main/${relPathPosix}`;
      post.headings = extractH2Headings(body);
      post.html = await markdownToHtml(post.body);
      posts.push(post);
    }

    return posts;
  } finally {
    try {
      rmSync(path.join(tmpDir, ".git"), { recursive: true, force: true });
    } catch {
      // best effort
    }
    try {
      rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // best effort
    }
  }
}
