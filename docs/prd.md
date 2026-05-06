# PRD — Juho Choi Personal Website

## Purpose
Personal site for Juho Choi to:
1. Convert recruiter / hiring-manager visits into NA SWE interview contact (**P-KPI**).
2. Build long-term engineering reputation through writing (**S-KPI**).

Every design choice is judged against these two KPIs. Anything that does not serve them is removed or simplified.

## Non-Goals
- Not a portfolio gallery, blog platform, or CMS product.
- Not a multi-tenant or community space.
- No comments, no on-site search, no pagination, no dark mode, no i18n in V1.

## Target Users (priority order)
| ID | Who | Entry | Time budget | Outcome they want |
|---|---|---|---|---|
| P1 | NA recruiter | LinkedIn → `/` (mobile-heavy) | 30–90s | Validate fit, download resume, capture email |
| P2 | NA senior eng / hiring manager | Recruiter link or direct → `/` | 3–10 min | Judge engineering depth via projects + writing |
| P3 | Engineer from social/HN | Direct → `/blog/{cat}/{slug}` | 5–15 min | Read, identify the author, follow |

P1 and P3 land on different pages. The post page must double as a mini-landing for P3 — without that, P3 leaves with no identity capture.

## Core Requirements
- Single-page landing: Hero · Experience · Education · Projects · Recent Writing · Contact.
- Blog index, per-category index, and post page.
- All content is plain markdown in repos; portable to any future framework.
- External repo `jh-choi98/harness-patterns` auto-publishes on push.
- Strong SEO: canonical URLs, OG images, sitemap, RSS (global + per-category), JSON-LD structured data.

## Constraints (verbatim from product owner)
- Minimize DB use → **no DB at all**.
- No extra screens beyond what is needed.
- ≤ 4 colors in UI.
- Minimize coupling, especially site ↔ content.
- Ship fast > be feature-rich.

## Success Criteria
- Push to harness-patterns auto-deploys site within minutes.
- No post requires site-specific frontmatter; H1 + blockquote + git history are enough.
- Migrating to a different SSG would not require modifying any post.
- Lighthouse ≥ 95 on landing and post pages.
- Cost ≤ $12/year (domain only; everything else $0).

## Accepted Trade-offs
- `content/` lives inside the site repo for V1 (one-repo simplicity > strict separation). Mitigation: posts carry no site-specific metadata; `content/` can be extracted with one config change.
- Every build clones external repos fresh (no build cache). Loses ~5s; gains determinism.
- No comments. Engagement loss accepted to remove ops surface and a third-party dependency.
- Loud-fail on external fetch errors (better than serving stale or partial).

## Cost Profile
- Hosting (Cloudflare Pages), analytics (CF Web Analytics), GitHub, fonts (Pretendard OFL), all dependencies: **$0**.
- Optional domain: ~$12/year (Cloudflare Registrar).
- Traffic spikes: $0 (CF Pages unmetered bandwidth).
