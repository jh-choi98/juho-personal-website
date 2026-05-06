# docs-diff: mvp

Baseline: `bfafd0d`

## `docs/code-architecture.md`

```diff
diff --git a/docs/code-architecture.md b/docs/code-architecture.md
index be1244c..c5908d4 100644
--- a/docs/code-architecture.md
+++ b/docs/code-architecture.md
@@ -6,6 +6,17 @@
 - **TypeScript** everywhere.
 - **Markdown only** — no MDX. Keeps XSS surface minimal and content portable.
 
+## NPM Scripts
+
+| Script | Purpose |
+|---|---|
+| `npm run dev` | Astro dev server |
+| `npm run build` | Production build (`astro build`) |
+| `npm run preview` | Serve `dist/` for verification |
+| `npm test` | Run vitest once |
+| `npm run test:watch` | vitest watch mode |
+| `npm run audit` | `npm audit --audit-level=high` (CI gate) |
+
 ## Directory Layout
 ```
 juho-personal-website/
```

## `docs/data-schema.md`

```diff
diff --git a/docs/data-schema.md b/docs/data-schema.md
index e2ff34f..a591e2e 100644
--- a/docs/data-schema.md
+++ b/docs/data-schema.md
@@ -133,3 +133,40 @@ Zod schema enforces types in the Astro content collection. Fails the build on mi
 - No frontmatter required of content authors.
 - No category list inside content repos.
 - No analytics state stored on the site.
+
+## Pure Library Functions (signatures)
+
+These signatures lock the contract between the loader, parser, and git-meta layer. Phase 3 implements them; tests in `src/lib/*.test.ts` cover each branch noted below. Placeholder types (`NormalizeInput`, `NormalizeDefaults`, `GitMeta`) are concretized in phase 3.
+
+```ts
+// src/lib/parse-markdown.ts
+export function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string }
+export function extractH1(body: string): string | null
+export function extractFirstBlockquote(body: string): string | null
+export function extractFirstParagraph(body: string, max: number): string
+export function rewriteInternalLink(href: string, ctx: { sourceCategory: string }): string
+export function rewriteImage(src: string, ctx: { repoUrl: string; sourcePath: string }): { src: string; refused?: true }
+
+// src/lib/content-loader.ts
+export function normalizePost(input: NormalizeInput, defaults: NormalizeDefaults, gitMeta: GitMeta | null): Post
+
+// src/lib/git-meta.ts
+export async function extractGitDates(filepath: string, repoDir: string): Promise<{ firstCommit: Date; lastCommit: Date } | null>
+```
+
+### Behavior rules (one line each)
+
+- `parseFrontmatter` — splits a YAML frontmatter block (if present) from the body; returns `{ data: {}, body: raw }` when absent.
+- `extractH1` — returns the first `# H1` as raw text (no markdown formatting strip, no anchor extraction). Returns `null` when no H1 exists.
+- `extractFirstBlockquote` — first `>` blockquote anywhere in the body; consecutive blockquote lines are space-joined into one string. Returns `null` if none.
+- `extractFirstParagraph` — first paragraph block; if its length exceeds `max`, truncate with an ellipsis (`…`).
+- `rewriteInternalLink` — relative `*.md` links become `/blog/{sourceCategory}/{slug}` (anchors preserved). External, `mailto:`, `tel:`, and absolute URL paths pass through unchanged. Subdir paths are kept as-is (graceful no-op).
+- `rewriteImage` — SVG returns `{ src, refused: true }` (XSS defense). `.png` / `.jpg` / `.jpeg` / `.webp` / `.gif` are rewritten to the site's public URL. External `http(s)://` URLs are returned unchanged.
+- `normalizePost` — applies field priority **frontmatter > H1 + first blockquote > body**. Throws on missing `title` (loud fail per ADR-005). `tags` = `frontmatter.tags ∪ defaults.defaultTags`, de-duped. `updatedAt` is `null` when equal to `publishedAt`. **Does not** filter `draft`; that is the loader's job.
+- `extractGitDates` — returns `null` when the file has no git history (graceful fallback to frontmatter dates); otherwise returns first/last commit `Date`.
+
+### Placeholder types (phase 3 will concretize)
+
+- `NormalizeInput = { path, slug, category, source, frontmatter, body }`
+- `NormalizeDefaults = { defaultTags, source }`
+- `GitMeta = { firstCommit: Date; lastCommit: Date }`
```

## `docs/testing.md`

```diff
diff --git a/docs/testing.md b/docs/testing.md
index 473118d..371e74b 100644
--- a/docs/testing.md
+++ b/docs/testing.md
@@ -26,6 +26,10 @@ Do not test (❌):
 
 - **vitest** with the default Astro/Vite config. Add `vitest.config.ts` at the repo root only when `src/lib/` gets its first test.
 - Test files sit next to the module: `src/lib/parse-markdown.ts` + `src/lib/parse-markdown.test.ts`. No `__tests__/` folder.
+- **Fixture folder**: `src/lib/__fixtures__/` is the fixed location for all fixture files (markdown samples, expected outputs). Do not scatter fixtures elsewhere.
+- **`package.json` scripts** (registered when the first test lands):
+  - `"test": "vitest run"` — one-shot run, used by CI.
+  - `"test:watch": "vitest"` — watch mode for local dev.
 - Run: `npm test` (one-shot), `npm run test:watch` (watch). Wire both into `package.json` when the first test lands — not before.
 - CI: run `npm test && npm run build` on push. The build itself is half the integration test (Zod validation, link resolution, image fetch).
 
```
