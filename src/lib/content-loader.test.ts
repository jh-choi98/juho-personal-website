import { describe, it, expect } from "vitest";
import { normalizePost, type NormalizeInput } from "./content-loader";

const baseInput = (over: Partial<NormalizeInput> = {}): NormalizeInput => ({
  path: "content/posts/example.md",
  slug: "example",
  category: "engineering",
  source: "local",
  frontmatter: {},
  body: "# H1 Title\n\n> Blockquote summary.\n\nbody paragraph here.\n",
  ...over,
});

const gitMeta = {
  firstCommit: new Date("2024-01-01T00:00:00Z"),
  lastCommit: new Date("2024-06-01T00:00:00Z"),
};

describe("normalizePost", () => {
  it("prefers frontmatter title and description", () => {
    const post = normalizePost(
      baseInput({
        frontmatter: { title: "FM Title", description: "FM Desc", date: "2024-01-01" },
      }),
      { defaultTags: [] },
      null
    );
    expect(post.title).toBe("FM Title");
    expect(post.summary).toBe("FM Desc");
  });

  it("falls back to H1 + blockquote when frontmatter is empty", () => {
    const post = normalizePost(
      baseInput({ frontmatter: {} }),
      { defaultTags: [] },
      gitMeta
    );
    expect(post.title).toBe("H1 Title");
    expect(post.summary).toBe("Blockquote summary.");
  });

  it("falls back to first paragraph when no blockquote and no description", () => {
    const post = normalizePost(
      baseInput({ body: "# H1 Title\n\nA short paragraph.\n" }),
      { defaultTags: [] },
      gitMeta
    );
    expect(post.summary).toBe("A short paragraph.");
  });

  it("throws when title cannot be resolved (no frontmatter, no H1)", () => {
    expect(() =>
      normalizePost(
        baseInput({ frontmatter: {}, body: "Just body, no heading.\n" }),
        { defaultTags: [] },
        gitMeta
      )
    ).toThrow(/missing title/i);
  });

  it("falls back to gitMeta.firstCommit when frontmatter.date is absent", () => {
    const post = normalizePost(
      baseInput(),
      { defaultTags: [] },
      gitMeta
    );
    expect(post.publishedAt.getTime()).toBe(gitMeta.firstCommit.getTime());
  });

  it("merges and de-duplicates tags, preserving input order", () => {
    const post = normalizePost(
      baseInput({ frontmatter: { tags: ["a", "b"], date: "2024-01-01" } }),
      { defaultTags: ["b", "c"] },
      null
    );
    expect(post.tags).toEqual(["a", "b", "c"]);
  });

  it("nulls updatedAt when it equals publishedAt", () => {
    const same = new Date("2024-03-15T12:00:00Z");
    const post = normalizePost(
      baseInput(),
      { defaultTags: [] },
      { firstCommit: same, lastCommit: same }
    );
    expect(post.publishedAt.getTime()).toBe(same.getTime());
    expect(post.updatedAt).toBe(null);
  });

  it("does not filter draft: true posts", () => {
    const post = normalizePost(
      baseInput({ frontmatter: { draft: true, date: "2024-01-01" } }),
      { defaultTags: [] },
      null
    );
    expect(post.title).toBe("H1 Title");
  });

  it("throws when neither frontmatter.date nor gitMeta is available", () => {
    expect(() =>
      normalizePost(baseInput(), { defaultTags: [] }, null)
    ).toThrow(/missing publishedAt/i);
  });
});
