# Testing

## Principles

1. **Tests are a safety net, not a checkbox.** The goal is "safe to change," not "it ran once."
2. **Pull deterministic logic into pure functions, then unit-test it.** Parsing, formatting, link/image rewriting, slug derivation, frontmatter normalization — all of this lives in `src/lib/*` and gets a sibling `*.test.ts`.
3. **Do not mock the filesystem, network, or git.** Mocks lie. Either run the real thing on a fixture, or skip.
4. **If a function is hard to test, the design is wrong.** Separate pure logic from side effects first; test the pure half.
5. **No coverage target.** The metric is whether a regression in a load-bearing branch (H1 extraction, link rewrite, sanitize allowlist) would actually fail a test.

## Scope

Test (✅):
- `src/lib/parse-markdown.ts` — H1 + blockquote extraction, internal link rewrite to site routes, image rewrite, sanitize allowlist (http/https/mailto/tel), SVG refusal.
- `src/lib/content-loader.ts` — entry shape normalization, frontmatter > H1+blockquote > body precedence.
- `src/lib/git-meta.ts` — first/last commit date selection on a fixture repo (real `simple-git`, throwaway temp dir; no mocks).
- Anything new under `src/lib/` that is pure and has ≥ 3 branches.

Do not test (❌):
- Astro page rendering — verify by `astro build` + opening the page, plus Lighthouse on landing/post (already a success criterion in the PRD).
- The remote loader's network call (clone of `harness-patterns`) — covered by the real build. The PRD mandates loud-fail, so a broken fetch fails CI naturally.
- OG image bytes, RSS XML formatting, sitemap structure — eyeball once; re-check only when the generator changes.
- One-shot scripts under `scripts/`.

## Tooling

- **vitest** with the default Astro/Vite config. Add `vitest.config.ts` at the repo root only when `src/lib/` gets its first test.
- Test files sit next to the module: `src/lib/parse-markdown.ts` + `src/lib/parse-markdown.test.ts`. No `__tests__/` folder.
- **Fixture folder**: `src/lib/__fixtures__/` is the fixed location for all fixture files (markdown samples, expected outputs). Do not scatter fixtures elsewhere.
- **`package.json` scripts** (registered when the first test lands):
  - `"test": "vitest run"` — one-shot run, used by CI.
  - `"test:watch": "vitest"` — watch mode for local dev.
- Run: `npm test` (one-shot), `npm run test:watch` (watch). Wire both into `package.json` when the first test lands — not before.
- CI: run `npm test && npm run build` on push. The build itself is half the integration test (Zod validation, link resolution, image fetch).

## Workflow

After implementing any module in `src/lib/`:

1. Write tests for the pure functions in the same PR.
2. Run them; all must pass.
3. If a test fails, fix the implementation, not the test.
4. Only then move on.

Do not batch tests at the end of a phase. A phase ends with green tests for what that phase added.

## Case Selection

For each pure function, cover:

- Golden path (1–2 typical inputs).
- Empty / single-element / whitespace-only input.
- Each branch of every `if`.
- Real bug inputs from past posts (paste verbatim once a post breaks something).
- Idempotency: calling twice yields the same result (catches `/g` regex `lastIndex` leaks and shared mutable state).

Stop when "if this breaks, will the test catch it?" is yes for every load-bearing branch. Do not pad for coverage.

## Fixtures

- Markdown fixtures: `src/lib/__fixtures__/*.md`. Keep them small and named after the case (`h1-only.md`, `blockquote-as-description.md`, `external-svg-image.md`).
- Git fixtures for `git-meta`: build a temp repo in the test with two commits; let it be torn down by the test runner. No committed `.git` directories in the repo.
