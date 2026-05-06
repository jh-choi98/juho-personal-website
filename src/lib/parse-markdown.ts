import matter from "gray-matter";

export function parseFrontmatter(raw: string): {
  data: Record<string, unknown>;
  body: string;
} {
  const result = matter(raw);
  return { data: result.data as Record<string, unknown>, body: result.content };
}

export function extractH1(body: string): string | null {
  const lines = body.split("\n");
  for (const line of lines) {
    const match = line.match(/^#\s+(.*)$/);
    if (match) return match[1].trim();
  }
  return null;
}

export function extractFirstBlockquote(body: string): string | null {
  const lines = body.split("\n");
  const buffer: string[] = [];
  let started = false;

  for (const line of lines) {
    const match = line.match(/^>\s?(.*)$/);
    if (match) {
      buffer.push(match[1].trim());
      started = true;
    } else if (started) {
      break;
    }
  }

  if (buffer.length === 0) return null;
  return buffer.join(" ").trim();
}

function isBlockLine(line: string): boolean {
  const trimmed = line.trim();
  if (trimmed === "") return true;
  if (/^#{1,6}\s/.test(trimmed)) return true;
  if (/^>/.test(trimmed)) return true;
  if (/^[-*+]\s/.test(trimmed)) return true;
  if (/^\d+\.\s/.test(trimmed)) return true;
  if (/^```/.test(trimmed)) return true;
  return false;
}

export function extractFirstParagraph(body: string, max: number): string {
  const lines = body.split("\n");
  const buffer: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed === "") {
      if (buffer.length > 0) break;
      continue;
    }
    if (isBlockLine(line)) {
      if (buffer.length > 0) break;
      continue;
    }
    buffer.push(trimmed);
  }

  const paragraph = buffer.join(" ");
  if (paragraph.length > max) {
    return paragraph.slice(0, max).trimEnd() + "…";
  }
  return paragraph;
}

export function rewriteInternalLink(
  href: string,
  ctx: { sourceCategory: string }
): string {
  if (/^https?:\/\//i.test(href)) return href;
  if (/^mailto:/i.test(href)) return href;
  if (/^tel:/i.test(href)) return href;
  if (href.startsWith("/")) return href;

  const hashIdx = href.indexOf("#");
  const base = hashIdx >= 0 ? href.slice(0, hashIdx) : href;
  const anchor = hashIdx >= 0 ? href.slice(hashIdx) : "";

  if (base.includes("/")) return href;
  if (!/\.md$/i.test(base)) return href;

  const slug = base.replace(/\.md$/i, "");
  return `/writing/${ctx.sourceCategory}/${slug}${anchor}`;
}

export function rewriteImage(
  src: string,
  ctx: { repoUrl: string; sourcePath: string }
): { src: string; refused?: true } {
  if (/\.svg$/i.test(src)) return { src, refused: true };
  if (/^https?:\/\//i.test(src)) return { src };

  let repoSlug = ctx.repoUrl.replace(/\.git$/i, "").replace(/\/+$/, "");
  const lastSlash = repoSlug.lastIndexOf("/");
  if (lastSlash >= 0) repoSlug = repoSlug.slice(lastSlash + 1);

  const filename = src.split("/").pop() ?? src;
  return { src: `/img/${repoSlug}/${filename}` };
}
