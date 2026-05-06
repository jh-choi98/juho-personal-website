import type { Post } from "./types";
import {
  extractH1,
  extractFirstBlockquote,
  extractFirstParagraph,
} from "./parse-markdown";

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
