import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import {
  parseFrontmatter,
  extractH1,
  extractFirstBlockquote,
  extractFirstParagraph,
  rewriteInternalLink,
  rewriteImage,
} from "./parse-markdown";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const fixtureDir = join(__dirname, "__fixtures__");
const readFixture = (name: string) => readFileSync(join(fixtureDir, name), "utf8");

describe("parseFrontmatter", () => {
  it("extracts frontmatter and body", () => {
    const raw = readFixture("with-frontmatter.md");
    const { data, body } = parseFrontmatter(raw);
    expect(data).toEqual({ title: "From FM", description: "From FM desc" });
    expect(body).toContain("# Different H1");
    expect(body).toContain("> Different blockquote.");
  });

  it("returns empty data when no frontmatter", () => {
    const raw = readFixture("h1-only.md");
    const { data, body } = parseFrontmatter(raw);
    expect(data).toEqual({});
    expect(body).toContain("# Hello");
  });
});

describe("extractH1", () => {
  it("extracts H1 from a basic body (golden)", () => {
    expect(extractH1(readFixture("h1-only.md"))).toBe("Hello");
  });

  it("returns the first H1 when multiple exist", () => {
    expect(extractH1(readFixture("multiple-h1.md"))).toBe("First");
  });

  it("returns null when no H1 exists", () => {
    expect(extractH1(readFixture("no-h1.md"))).toBe(null);
  });

  it("trims surrounding whitespace from the heading text", () => {
    expect(extractH1("#    Spaced Title    \n\nbody.")).toBe("Spaced Title");
  });

  it("does not strip markdown formatting", () => {
    expect(extractH1("# Hello **bold** and `code`")).toBe(
      "Hello **bold** and `code`"
    );
  });

  it("is idempotent across repeated calls", () => {
    const body = readFixture("multiple-h1.md");
    const a = extractH1(body);
    const b = extractH1(body);
    expect(a).toBe(b);
    expect(a).toBe("First");
  });
});

describe("extractFirstBlockquote", () => {
  it("captures a blockquote that follows H1", () => {
    expect(extractFirstBlockquote(readFixture("h1-and-blockquote.md"))).toBe(
      "Summary line."
    );
  });

  it("captures a blockquote that appears mid-body", () => {
    const body = "# Hello\n\nbefore\n\n> Mid blockquote\n\nafter\n";
    expect(extractFirstBlockquote(body)).toBe("Mid blockquote");
  });

  it("returns null when no blockquote exists", () => {
    expect(extractFirstBlockquote(readFixture("h1-only.md"))).toBe(null);
  });

  it("space-joins consecutive blockquote lines", () => {
    expect(
      extractFirstBlockquote(readFixture("h1-and-multiline-blockquote.md"))
    ).toBe("Line one Line two");
  });
});

describe("extractFirstParagraph", () => {
  it("returns the first paragraph (golden)", () => {
    const body = "# Title\n\nFirst paragraph here.\n\nSecond.\n";
    expect(extractFirstParagraph(body, 80)).toBe("First paragraph here.");
  });

  it("truncates with an ellipsis when exceeding max", () => {
    const long = "a".repeat(100);
    const body = `# T\n\n${long}\n`;
    const out = extractFirstParagraph(body, 10);
    expect(out.endsWith("…")).toBe(true);
    expect(out.slice(0, -1).length).toBeLessThanOrEqual(10);
  });

  it("returns empty string for an empty body", () => {
    expect(extractFirstParagraph("", 80)).toBe("");
  });

  it("returns empty string when only headings exist", () => {
    expect(extractFirstParagraph("# Just heading\n\n## Sub\n", 80)).toBe("");
  });
});

describe("rewriteInternalLink", () => {
  const ctx = { sourceCategory: "engineering" };

  it("rewrites a flat *.md to /writing/{cat}/{slug}", () => {
    expect(rewriteInternalLink("other-pattern.md", ctx)).toBe(
      "/writing/engineering/other-pattern"
    );
  });

  it("preserves anchor on rewrite", () => {
    expect(rewriteInternalLink("other.md#sec", ctx)).toBe(
      "/writing/engineering/other#sec"
    );
  });

  it("passes through external http(s) URLs", () => {
    expect(rewriteInternalLink("https://example.com/x", ctx)).toBe(
      "https://example.com/x"
    );
    expect(rewriteInternalLink("http://example.com/x", ctx)).toBe(
      "http://example.com/x"
    );
  });

  it("passes through mailto: URLs", () => {
    expect(rewriteInternalLink("mailto:a@b.com", ctx)).toBe("mailto:a@b.com");
  });

  it("passes through absolute paths", () => {
    expect(rewriteInternalLink("/about", ctx)).toBe("/about");
  });

  it("passes through subdir relative paths (graceful no-op)", () => {
    expect(rewriteInternalLink("sub/foo.md", ctx)).toBe("sub/foo.md");
  });
});

describe("rewriteImage", () => {
  const ctx = {
    repoUrl: "https://github.com/jh-choi98/harness-patterns",
    sourcePath: "post/example.md",
  };

  it("rewrites .png to /img/{repoSlug}/{filename}", () => {
    expect(rewriteImage("photo.png", ctx)).toEqual({
      src: "/img/harness-patterns/photo.png",
    });
  });

  it("rewrites .jpg / .jpeg / .webp / .gif", () => {
    expect(rewriteImage("a.jpg", ctx).src).toBe("/img/harness-patterns/a.jpg");
    expect(rewriteImage("a.jpeg", ctx).src).toBe(
      "/img/harness-patterns/a.jpeg"
    );
    expect(rewriteImage("a.webp", ctx).src).toBe(
      "/img/harness-patterns/a.webp"
    );
    expect(rewriteImage("a.gif", ctx).src).toBe("/img/harness-patterns/a.gif");
  });

  it("refuses .svg (lowercase)", () => {
    expect(rewriteImage("icon.svg", ctx)).toEqual({
      src: "icon.svg",
      refused: true,
    });
  });

  it("refuses .SVG (uppercase)", () => {
    expect(rewriteImage("icon.SVG", ctx)).toEqual({
      src: "icon.SVG",
      refused: true,
    });
  });

  it("passes through external http(s) image URLs", () => {
    expect(rewriteImage("https://cdn.example.com/x.png", ctx)).toEqual({
      src: "https://cdn.example.com/x.png",
    });
  });
});
