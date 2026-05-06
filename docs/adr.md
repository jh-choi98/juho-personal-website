# Architecture Decision Records

Each ADR captures a single decision: the forces in play, the choice made, and the consequences accepted. Append-only — newer ADRs may supersede older ones, but we don't rewrite history.

---

## ADR-001 — Astro for the SSG
**Status**: Accepted.
**Context**: Need fast static output, strong SEO, low JS by default, easy migration off later.
**Decision**: Astro 5.
**Alternatives**: Hugo (faster but Go templates, weaker component story); 11ty (simpler, weaker components); Next.js (overkill, JS-heavy).
**Consequences**: Component ergonomics + content collections + zero-JS by default. Locks us into Astro's content layer API for the loader.

## ADR-002 — Markdown only, no MDX
**Status**: Accepted.
**Context**: Decoupling — posts must work in any future SSG. MDX embeds React, coupling content to a framework.
**Decision**: `.md` only.
**Consequences**: No inline interactive components. Smaller XSS surface. Trade interactive embeds for portability.

## ADR-003 — Content lives in markdown repos, not a CMS
**Status**: Accepted.
**Context**: Owner explicitly wants posts decoupled from the site so the site can be replaced without losing content. DB use must be minimized.
**Decision**: All posts are markdown files. `harness-patterns` is an external repo, cloned at build. Other categories live in local `content/` for V1, extractable later.
**Consequences**: Migration cost is near-zero. No rich CMS UX, no draft preview environment.

## ADR-004 — Build-time `git clone` (not submodule, not API)
**Status**: Accepted.
**Context**: Need git history for dates and decoupled fetching.
**Alternatives**: submodule (couples site repo to content commits); GitHub API (rate limits, separate calls for history).
**Decision**: `simple-git` clone inside the Astro custom loader; delete `.git/` after metadata extraction.
**Consequences**: Single source of metadata. Build depends on GitHub being reachable; mitigated by fail-fast.

## ADR-005 — Frontmatter optional; markdown convention is the fallback
**Status**: Accepted.
**Context**: harness-patterns posts use `# Title\n> Summary` and have no frontmatter. Forcing frontmatter would couple authoring to site presentation.
**Decision**: Field priority: frontmatter > H1 + first blockquote > git history. Missing `title` is a build failure; everything else degrades.
**Consequences**: Authoring stays clean. Parser is more complex. Title is intentionally strict — without it, a post is unidentifiable.

## ADR-006 — One-level categories + free-form tags
**Status**: Accepted (supersedes a draft using "Patterns" as a category name and a draft using two-level `Engineering > AI/ML`).
**Context**: Owner pushed back on subject-based names like "Harness Engineering" — terminology is volatile. Two-level categories were considered but violate the "no extra screens" constraint and feel sparse with few posts.
**Decision**: Single-level categories (`engineering`, future `notes`/`essays`). Cross-cutting tags carry topic signals (`ai-ml`, `agent-harness`, `patterns`).
**Consequences**: Categories stay stable across years. Specialized signals live in tags + post titles + summaries.

## ADR-007 — Category metadata in site config, not in content repos
**Status**: Accepted.
**Context**: Categories are a presentation concept. Putting them in content repos would force content to know the site.
**Decision**: `site.config.categories` and `site.config.externalRepos[]` map repos/folders to categories. Content repos are unaware.
**Consequences**: Renaming a category is a one-line change. External repos are reusable by any future site.

## ADR-008 — `content/` lives inside the site repo for V1
**Status**: Accepted (with mitigations).
**Context**: Owner has zero general posts. A separate `juho-content` repo would be empty for now. Strict decoupling vs setup overhead.
**Decision**: Keep `content/` in the site repo. The loader treats it identically to remote sources (same interface). Posts carry no site-specific metadata.
**Consequences**: Slight coupling in V1. Migration to a separate repo is `git mv content/ ../juho-content && ...` plus one config change. Decoupling principle preserved at the content layer.

## ADR-009 — Cloudflare Pages for hosting
**Status**: Accepted.
**Context**: Need free tier, fast CDN, GitHub auto-deploy, deploy hooks for triggering from external repos.
**Decision**: Cloudflare Pages.
**Alternatives**: Vercel/Netlify (similar tiers); GitHub Pages (no deploy hook from external repos).
**Consequences**: $0/year, traffic-spike-proof. If terms ever change, static output ports to alternatives in minutes.

## ADR-010 — No DB, no CMS, no comments in V1
**Status**: Accepted.
**Context**: Owner constraint: minimize DB. Comments add ops surface and require third-party services (Giscus etc.) — coupling.
**Decision**: Pure static. Email is the contact channel. Subscribe = RSS + Twitter only.
**Consequences**: Lower per-post engagement. Zero ops cost. Revisit Giscus when post count > 30.

## ADR-011 — Toss-inspired 4-color palette with adjusted muted gray
**Status**: Accepted.
**Context**: Owner picked toss.tech aesthetic. Constraint: ≤ 4 colors. Original muted `#8B95A1` failed WCAG AA on white (2.7:1).
**Decision**: `#FFFFFF`, `#191F28`, `#6B7684` (4.6:1, AA-passing), `#3182F6`. Blue is restricted to links/CTAs (fails AA at small body sizes).
**Consequences**: Visual identity matches inspiration; accessibility maintained. The 4-color rule applies to UI chrome only — code-block syntax highlighting is content, not UI.

## ADR-012 — Pretendard, Latin subset only
**Status**: Accepted.
**Context**: Site is English-targeted. Full Pretendard (~1.2MB) is wasteful.
**Decision**: `@fontsource-variable/pretendard`, Latin subset, self-hosted.
**Consequences**: Smaller LCP. If Korean posts appear later, load Korean subset on those pages only.

## ADR-013 — No dark mode in V1
**Status**: Accepted.
**Context**: Toss aesthetic is light-only. Dark mode means designing two palettes and testing both.
**Decision**: Light only.
**Consequences**: Faster shipping. Revisit post-V1.

## ADR-014 — Resume is a single redacted PDF in `public/`
**Status**: Accepted.
**Context**: Owner wants atomic resume. Phone/address in PDFs are doxxing risk.
**Decision**: `public/resume.pdf` with phone and street address redacted; full info shared during interviews.
**Consequences**: One file, easy update. Owner is responsible for redaction before commit.

## ADR-015 — Cloudflare Web Analytics with custom events
**Status**: Accepted.
**Context**: Need to measure P-KPI (recruiter conversion) without cookies / GDPR risk.
**Decision**: CF Web Analytics (free, cookieless). Custom events: `resume_download`, `email_click`, `social_click`, `external_post_click`.
**Consequences**: GDPR-safe, no cross-site retargeting. Sufficient as funnel proxies.

## ADR-016 — Build-time OG image generation (satori + resvg)
**Status**: Accepted.
**Context**: Social previews drive P3 click-through. Manual OG images are a maintenance tax.
**Decision**: Generate OG image per post at build via satori → resvg → PNG. Template: dark bg, large title, category label, name.
**Consequences**: ~200ms per post (negligible at our scale). Consistent previews with no per-post effort.

## ADR-017 — Canonical URLs point to the site
**Status**: Accepted.
**Context**: External-repo posts also exist on GitHub raw — duplicate-content risk.
**Decision**: Every post page sets `<link rel="canonical">` to the site URL.
**Consequences**: Search traffic concentrates on the site. GitHub raw is treated as the source-of-truth for *editing*, not for ranking.

## ADR-018 — Structured data: Person + Article (JSON-LD)
**Status**: Accepted.
**Context**: Rich snippets meaningfully improve SERP CTR for personal sites.
**Decision**: JSON-LD `Person` on landing, `Article` on each post.
**Consequences**: Slight schema maintenance. Big SEO upside.

## ADR-019 — Security defenses encoded in build
**Status**: Accepted.
**Context**: Static site has small XSS surface, but external content + dependencies introduce risk.
**Decision**: (a) raw HTML in markdown disabled; (b) `rehype-sanitize` with link-scheme allowlist `[http, https, mailto, tel]`; (c) reject SVG images at build; (d) delete `.git/` after metadata extraction; (e) email obfuscated client-side; (f) `.env*` git-ignored; (g) CI `npm audit --audit-level=high`.
**Consequences**: Limits inline embeds (no markdown-driven SVG). Acceptable for the threat model.

## ADR-020 — Loud failure on content fetch errors
**Status**: Accepted.
**Context**: External fetch can fail. Choices: silently omit, use stale cache, or fail.
**Decision**: Build fails fast. No build cache for V1.
**Consequences**: Site can't redeploy if GitHub is down. Accepted for determinism — no surprises in what shipped. Mitigation later: build cache or stale-OK fallback.

## ADR-021 — Components flat until ~30
**Status**: Accepted.
**Context**: Premature folder structure slows shipping.
**Decision**: Single `src/components/` folder; revisit at ~30 files.
**Consequences**: Mild import friction later; worth the early simplicity.

## ADR-022 — Pagination, search, comments deferred
**Status**: Accepted.
**Context**: All add complexity; none gate V1 success.
**Decision**: Defer. Revisit when post count > 30 (search) or > 50 (pagination), or when engagement justifies (comments).
**Consequences**: V1 ships sooner. UX gaps acceptable at current post volume.

## ADR-023 — Chip filter only when ≥2 active categories
**Status**: Accepted.
**Context**: V1 has one active category (`engineering`). Showing "All / Engineering" chips at this stage produces identical results — pure noise.
**Decision**: Render chips only when ≥2 categories are active. Below threshold, show only the header.
**Consequences**: Cleaner V1. Auto-activates as content grows.

## ADR-024 — Email obfuscation via client-rendered JS
**Status**: Accepted.
**Context**: Plain-text mailto exposes the address to scraping bots; a contact form requires server-side handling and DB.
**Decision**: Email is rendered to the DOM by a small JS island from segmented strings.
**Consequences**: Bots without JS execution miss it. Real users with JS off see the obfuscated form (still readable). Acceptable trade.
