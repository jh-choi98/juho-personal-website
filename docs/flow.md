# User Flows

Three personas, three entry shapes. The site must serve all three without bloating the landing or the post page.

## Persona Index
| ID | Who | Entry | Time | Goal |
|---|---|---|---|---|
| P1 | NA recruiter | LinkedIn → `/` | 30–90s | Validate fit, download resume, capture email |
| P2 | NA senior eng / HM | Direct or recruiter link → `/` | 3–10 min | Judge engineering depth |
| P3 | Engineer from social | Direct → `/blog/{cat}/{slug}` | 5–15 min | Read, identify author, follow |

Asymmetry to remember: **P3 never sees the landing**. The post page must carry author identity + follow paths on its own.

---

## Flow A — Recruiter 90-Second Scan (P1, top priority)

1. Land on `/`. Above-the-fold renders: name, tagline, location + work status, **primary CTA: Resume PDF**, secondary: Email / LinkedIn / GitHub.
2. Skim Experience + Education for credibility (5–20s).
3. Click Resume → PDF downloads → fires `resume_download` event.
4. Click Email → `mailto:` + clipboard copy → fires `email_click`. (Email is obfuscated; rendered by JS.)
5. Exit.

Failure mode: missing location/work-status causes immediate drop-off. Both fields are required, not optional.

## Flow B — Engineer Verification (P2)

1. Same opening as Flow A (~30s).
2. Open a Project card → exits to **Demo > GitHub** (Demo wins if present).
3. Click `/blog` (or Engineering chip when ≥2 categories exist) → category page.
4. Read 1 post end-to-end.
5. Click GitHub link from post-page author card → exits to GitHub.

Critical artifact: post quality + post-page footer (Author card, prev/next) decide whether P2 takes action.

## Flow C — Direct Post Arrival (P3, social/HN)

1. Land directly on `/blog/{cat}/{slug}`. No landing context.
2. Read post.
3. Reach footer:
   - **Author card**: name + 1-line bio + Resume link + LinkedIn / GitHub / Twitter
   - **Prev / Next**: same-category navigation
   - **Subscribe**: RSS + Twitter follow
4. Optional hop to `/`.

Without the footer, P3 leaves with no identity capture and no follow path. The footer is non-negotiable.

---

## Page-Level Information Hierarchy

### `/` (landing, single-page scroll)
```
Hero
  ├─ Name (display type)
  ├─ Tagline + (optional) secondary tagline
  ├─ Location · Work status
  └─ CTAs: Resume (primary) · Email · LinkedIn · GitHub · Twitter?
Experience           (no count cap)
Education            (no count cap)
Projects             (no count cap; thumbnails encouraged)
Recent Writing       (3 cards + "All posts →")
Contact + Footer
```

### `/blog`
- Header + 1-line description.
- Category chips: **only when ≥2 active categories exist**. Chip click navigates to `/blog/{cat}` (route, not querystring — better SEO).
- Card list (newest first): category label, title, summary (2-line clamp), date, reading time, tags.

### `/blog/{category}`
- Category header with description (drives SEO + sets reader expectation).
- Same card list, filtered.

### `/blog/{category}/{slug}` (most important page)
```
Top meta
  ├─ Category breadcrumb (link)
  ├─ Title (H1, large)
  └─ Date · Updated (if differs) · Reading time · Tags
Body                 (Shiki, anchor headings, sanitized markdown)
ToC sticky right     (only when H2 ≥ 3)
Toolbar
  ├─ Share: Twitter · LinkedIn (small text links)
  └─ Edit on GitHub
Author card          (name · 1-line bio · Resume · social icons)
Prev / Next          (same category)
Subscribe            (RSS + Twitter follow)
```

### `/404`
Short message + link home + 3 most recent posts. `noindex`.

---

## CTA Hierarchy (consistent across pages)
- **Primary**: Resume PDF download.
- **Secondary**: Email.
- **Tertiary**: LinkedIn / GitHub / Twitter icons.

The author card on post pages mirrors this hierarchy at smaller scale.

---

## Analytics Events (KPI proxies)
| Event | When | Maps to |
|---|---|---|
| `resume_download` | Resume button or link click | P-KPI |
| `email_click` | mailto / copy email | P-KPI |
| `social_click` | label: linkedin \| github \| twitter | Both KPIs |
| `external_post_click` | Outbound from project cards or post body | S-KPI |

Page views (auto) measure reach. The four custom events approximate the conversion funnel.

---

## Implicit UX Principles (from prior decisions)
- One-level categories only. Tags carry topic specifics.
- Chips appear only when they distinguish content (≥2 active categories).
- "Selected" prefixes were removed when caps were lifted: `Experience` / `Projects` is honest about what's shown.
- No on-page comments, search, or pagination in V1; revisit at thresholds (post count > 30 / 50, or signal of demand).
