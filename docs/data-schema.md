# Data Schema

All data is static; no DB. Three domains:
1. **Post** — content compiled from markdown sources.
2. **Site config** — single source of truth for everything else.
3. **CategoryMeta** — presentation mapping, lives inside site config.

## Post
Resolved at compile time. Field priority: **frontmatter > markdown convention > git history**. This priority is the *decoupling contract*: posts can opt out of all frontmatter and still render correctly.

```ts
type Post = {
  slug: string                  // filename, or frontmatter.slug override
  category: string              // folder name (local) or mapped via externalRepos[]
  source: "local" | "harness-patterns"   // for editUrl + provenance

  title: string                 // frontmatter.title > first H1 > BUILD FAILS
  summary: string               // frontmatter.description > first blockquote > first paragraph (80-char clamp)
  tags: string[]                // (frontmatter.tags ∪ externalRepos[].defaultTags), de-duped
  publishedAt: Date             // frontmatter.date > git first-commit
  updatedAt: Date | null        // frontmatter.updated > git last-commit (null if equal to publishedAt)
  readingTime: number           // computed from body, 200 wpm

  body: string                  // raw markdown
  html: string                  // rendered: Shiki + rehype-sanitize + internal-link rewrite + image rewrite
  headings: { depth: number, text: string, slug: string }[]  // for ToC

  editUrl: string               // GitHub edit URL (source-aware)
}
```

**Failure policy**: missing `title` blocks the build (loud fail; without title a post is unidentifiable). Everything else degrades gracefully.

## Markdown Frontmatter (entirely optional)

When present, the parser recognizes:

```yaml
title: string             # overrides H1
description: string       # overrides first blockquote
slug: string              # overrides filename
date: ISO 8601            # overrides git first-commit
updated: ISO 8601         # overrides git last-commit
tags: [string]            # merged with defaultTags
draft: boolean            # excludes from build when true
```

Posts in `harness-patterns` use the `# Title\n> Summary` convention without frontmatter; the parser handles both shapes transparently. This is intentional — forcing frontmatter would couple the content repo to site presentation.

## CategoryMeta
Lives in `site.config.categories`. **External content repos must not know about site categorization** — that mapping is a presentation decision and stays in the site.

```ts
type CategoryMeta = {
  slug: string                  // "engineering"
  displayName: string           // "Engineering"
  description: string           // SEO + category page header
}
```

## Site Config
Single source of truth: `src/config/site.ts`. TypeScript object, type-checked at build.

```ts
type SiteConfig = {
  // Identity
  name: string                  // "Juho Choi"
  email: string
  location: string              // "Toronto, Canada"
  workStatus: string            // "Open to NA SWE roles"
  social: {
    github: string
    linkedin: string | null
    twitter: string | null      // null hides the icon
  }

  // Hero
  tagline: string               // primary line
  taglineSecondary: string | null

  // About-page data (kept in config, not in markdown — it isn't a post)
  experience: Experience[]      // no count cap
  education: Education[]        // no count cap
  projects: Project[]           // no count cap

  // Content sources & categories
  categories: Record<string, CategoryMeta>
  externalRepos: ExternalRepo[]

  // System
  siteUrl: string               // absolute base for OG, sitemap, canonical
  siteRepoUrl: string           // for "Edit on GitHub" of local posts + footer source link
  resumePdfPath: string         // "/resume.pdf"
  analytics: { cloudflareToken: string | null }
}

type Experience = {
  company: string
  companyUrl?: string
  role: string
  period: string                // free-form: "Mar 2023 – Present"
  impact: string[]              // 1–3 bullets
}

type Education = {
  school: string
  degree: string                // "BSc, Computer Science"
  period: string
  notes?: string                // honors / coursework / activities
}

type Project = {
  name: string
  description: string           // single line
  stack: string[]
  links: { github?: string; demo?: string; post?: string }
  thumbnail?: string            // path under /public
}

type ExternalRepo = {
  url: string                   // git clone URL
  category: string              // every post in this repo maps to this category
  defaultTags: string[]         // merged into every post's tags
}
```

## Validation
Zod schema enforces types in the Astro content collection. Fails the build on missing `title` or malformed frontmatter. No runtime fallbacks for type errors — they are bugs, not edge cases.

## Where Things Are NOT
- No DB.
- No JSON CMS files. Site config is a TS file.
- No frontmatter required of content authors.
- No category list inside content repos.
- No analytics state stored on the site.
