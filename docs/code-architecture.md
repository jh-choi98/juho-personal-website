# Code Architecture

## Stack
- **Astro 5** — SSG with content layer + custom loaders. Zero-JS by default.
- **Tailwind 4** — CSS-first config via `@theme`, fed from design tokens in CSS variables.
- **TypeScript** everywhere.
- **Markdown only** — no MDX. Keeps XSS surface minimal and content portable.

## NPM Scripts

| Script | Purpose |
|---|---|
| `npm run dev` | Astro dev server |
| `npm run build` | Production build (`astro build`) |
| `npm run preview` | Serve `dist/` for verification |
| `npm test` | Run vitest once |
| `npm run test:watch` | vitest watch mode |
| `npm run audit` | `npm audit --audit-level=high` (CI gate) |

## Directory Layout
```
juho-personal-website/
├── content/                    # Local markdown (extractable to its own repo later)
├── public/
│   ├── resume.pdf              # redacted (no phone/address)
│   └── projects/               # project thumbnails
├── src/
│   ├── config/site.ts          # single source of truth
│   ├── content.config.ts       # Astro v5 content collections + custom loader
│   ├── lib/
│   │   ├── content-loader.ts   # local + remote unified loader
│   │   ├── parse-markdown.ts   # H1/blockquote extraction, link/image rewrite
│   │   └── git-meta.ts         # simple-git: first/last commit dates
│   ├── components/             # flat (split when ~30 files)
│   ├── layouts/                # BaseLayout, PostLayout
│   ├── pages/
│   │   ├── index.astro
│   │   ├── 404.astro
│   │   ├── blog/index.astro
│   │   ├── blog/[category]/index.astro
│   │   ├── blog/[category]/[slug].astro
│   │   ├── blog/[category]/rss.xml.ts
│   │   ├── og/[...slug].png.ts # satori + resvg
│   │   └── rss.xml.ts
│   └── styles/tokens.css       # 4 colors + spacing + type scale (CSS vars)
├── astro.config.mjs            # @astrojs/sitemap integration
├── tailwind.config.ts
└── package.json
```

## Build Pipeline (single command)
```
npm run build → astro build
  ├─ glob loader: content/**/*.md
  ├─ custom loader: simple-git clone harness-patterns → tmp
  │   ├─ extract first/last commit per file
  │   ├─ parse markdown (frontmatter > H1+blockquote > body)
  │   ├─ DELETE .git/ after extraction      (security: kill any hooks)
  │   └─ feed entries into content collection
  ├─ Zod validation (build fails on missing title)
  ├─ rewrite internal markdown links to site routes (parse-markdown.ts)
  ├─ rewrite & fetch images; refuse SVG (parse-markdown.ts)
  ├─ render markdown → HTML via unified (lib/content-loader.ts: markdownToHtml)
  │   remark-parse → remark-gfm → remark-rehype (allowDangerousHtml: false)
  │   → rehype-slug → rehype-autolink-headings (behavior: "wrap")
  │   → rehype-external-links (target=_blank, rel=noopener noreferrer)
  │   → rehype-sanitize (clobberPrefix: "", href schemes: [http, https, mailto, tel])
  │   → rehype-stringify
  │   (Shiki via Astro's markdown config currently unused on this path; revisit when
  │    syntax highlighting is reintroduced. ADR-026 documents the rationale.)
  ├─ generate OG images (satori + resvg) per post + landing
  ├─ generate sitemap.xml + robots.txt
  └─ generate /rss.xml + /blog/[cat]/rss.xml (full-content feeds)
```

No prebuild step; the loader handles fetching inside the Astro pipeline.

## Auto-Deploy
```
push to jh-choi98/harness-patterns
  ↓ GitHub Action (single workflow in that repo)
  ↓ curl -X POST $CF_DEPLOY_HOOK   # secret on the repo
  ↓ Cloudflare Pages builds & deploys
```

The site repo deploys on its own pushes via Cloudflare Pages' Git integration.

## Decoupling Boundaries
| Layer | Knows about | Must not know about |
|---|---|---|
| Markdown content | Itself only | Site theme, categories, routes |
| Site config | Categories, external repos, presentation | — |
| Content loader | Both | Page templates |
| Page templates | Posts, site config | Loader internals |

## Coupling-Resistance Mechanisms
- Frontmatter is **optional**; markdown convention is the fallback. Posts move to any SSG with no rewrites.
- External repo categorization is declared in `site.externalRepos[]`, not in posts.
- Internal markdown links use relative `.md` paths; the rewriter resolves them to site routes at build.
- Resume is a single PDF, not a generated page — no schema lock-in.
- About-page data (Experience / Education / Projects) lives in site config, not markdown — it isn't post-shaped, so coercing it into markdown would create *more* coupling.

## Component Strategy
- Flat folder until ~30 components.
- Astro components are server-rendered; no hydration unless required.
- Email obfuscation needs a small client island (`client:idle`).
- Analytics event handlers attach via small inline scripts on interactive elements.

## Styling Tokens
4-color palette in `tokens.css` as CSS variables:
- `--color-bg: #FFFFFF`
- `--color-fg: #191F28`        (primary text)
- `--color-muted: #6B7684`     (secondary text — adjusted from #8B95A1 to pass WCAG AA at 4.6:1)
- `--color-accent: #3182F6`    (links + CTAs only; fails AA at small body sizes)

Tailwind `@theme` consumes these variables. Hex values never appear outside `tokens.css`.

The 4-color rule applies to UI chrome. Code-block syntax highlighting is treated as content, not UI.

## Security Defenses (encoded in code)
1. Markdown raw HTML disabled.
2. `rehype-sanitize` with link-scheme allowlist `[http, https, mailto, tel]`.
3. SVG images refused at build (XSS via embedded `<script>`).
4. `.git/` deleted after metadata extraction (any hooks neutralized).
5. Email rendered by client JS (basic spam-bot evasion).
6. `.env*` git-ignored.
7. CI runs `npm audit --audit-level=high` before build.

## Operations the Owner Owns
- Resume PDF redaction (phone/address out) before commit.
- harness-patterns `main` branch protection (PR review chokepoint — push = publish).
- Cloudflare Pages account 2FA + recovery codes.
- Dependabot security updates enabled on both repos.

## Cost Profile
- Hosting + analytics + GitHub + fonts + deps: **$0**.
- Domain: optional ~$12/year.
- Traffic spike (HN front page): $0 (Cloudflare Pages is unmetered).
