# Phase 7: SEO + RSS + Sitemap + OG + Analytics + Audit

## 사전 준비

문서:
- `/docs/code-architecture.md` (Build Pipeline 마지막 부분 — 산출물 목록)
- `/docs/adr.md` (ADR-015 analytics, ADR-016 OG, ADR-017 canonical, ADR-018 structured data, ADR-019 security)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물 (모두 읽고 일관성 유지):
- `src/layouts/BaseLayout.astro` (head 확장 대상)
- `src/layouts/PostLayout.astro` (canonical, structured data 전달)
- `src/pages/index.astro` (Person schema 전달)
- `src/pages/404.astro` (noindex 정리)
- `src/config/site.ts` (siteUrl, analytics token)
- `src/content.config.ts` (collection)

## 작업 내용

### 1. `/src/pages/rss.xml.ts`

`@astrojs/rss` 사용. 모든 글, full content (RSS body에 `post.html` 임베드).

```ts
import rss from "@astrojs/rss";
import { getCollection } from "astro:content";
import { site } from "../config/site";

export async function GET(context) {
  const posts = (await getCollection("posts")).sort(/* publishedAt desc */);
  return rss({
    title: site.name,
    description: site.tagline,
    site: context.site,
    items: posts.map(p => ({
      title: p.data.title,
      pubDate: p.data.publishedAt,
      description: p.data.summary,
      link: `/blog/${p.data.category}/${p.data.slug}`,
      content: p.data.html,   // full content
      categories: p.data.tags,
    })),
  });
}
```

### 2. `/src/pages/blog/[category]/rss.xml.ts`

각 카테고리별 RSS. `getStaticPaths`로 카테고리 매핑. 1번과 같은 형태로 카테고리 필터 적용.

### 3. `/src/pages/og/[...slug].png.ts`

satori + @resvg/resvg-js 사용. 모든 post + 홈에 대해 OG 이미지 생성.

- `getStaticPaths()`: 모든 post의 `{ params: { slug: \`${category}/${slug}\` } }` + 홈 `{ params: { slug: 'home' } }`
- 각 path에 대해:
  - satori로 JSX-like 트리 → SVG
  - `@resvg/resvg-js`로 SVG → PNG
  - 1200×630 px, 검은 배경 (`#191F28`), 흰색 큰 제목 (Pretendard, ~80px), 우상단 카테고리 라벨 (small, gray), 우하단 site.name
- Pretendard ttf 폰트 로드:
  - `node_modules/@fontsource-variable/pretendard/files/pretendard-cyrillic-wght-normal.woff2` 같은 woff2는 satori가 지원 안 할 수 있음 — ttf 또는 otf 필요
  - `@fontsource-variable/pretendard/ttf/pretendard.ttf` 또는 비슷한 경로 확인 후 사용. 실제 경로는 `node_modules` 안에서 ls로 찾을 것
  - fontsource는 일반적으로 `files/*.woff2`를 제공. ttf가 없으면 별도 fontsource regular 패키지를 추가하거나, satori의 woff2 호환 fork 사용. 가장 안전: ttf 변환 스크립트 또는 wofftf 패키지로 woff2 → ttf
  - 실제 구현 시 `node_modules/@fontsource-variable/pretendard/`에서 `files/` 또는 `ttf/`를 확인. ttf가 없으면:
    - `npm install @fontsource/pretendard` (non-variable, ttf 포함 가능)
    - 또는 cdn에서 ttf 다운로드 후 빌드 시 캐시
  - 가장 실용적: `@fontsource/pretendard` regular weight 추가 install + 그 ttf 사용

### 4. `/src/pages/robots.txt.ts`

Astro endpoint로 동적 생성:

```ts
import { site } from "../config/site";

export async function GET() {
  const body = `User-agent: *\nAllow: /\nSitemap: ${site.siteUrl}/sitemap-index.xml\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain" } });
}
```

### 5. `/src/layouts/BaseLayout.astro` 확장

기존 props 확장:

```ts
interface Props {
  title: string;
  description: string;
  canonical?: string;
  ogImage?: string;     // absolute URL
  ogType?: "website" | "article";
  noindex?: boolean;
  structuredData?: object | object[];   // JSON-LD
}
```

head에 추가:
- `<link rel="canonical" href={canonical}>` (canonical truthy일 때)
- OG meta:
  - `og:type` = ogType ?? "website"
  - `og:title` = title
  - `og:description` = description
  - `og:url` = canonical
  - `og:image` = ogImage (있을 때)
  - `og:site_name` = site.name
- Twitter card:
  - `twitter:card` = "summary_large_image"
  - `twitter:title`, `twitter:description`, `twitter:image`
- RSS auto-discovery: `<link rel="alternate" type="application/rss+xml" title="${site.name} RSS" href="/rss.xml">`
- noindex일 때: `<meta name="robots" content="noindex">`
- structuredData 있으면: `<script type="application/ld+json" set:html={JSON.stringify(structuredData)} />`
- CF Web Analytics: `site.analytics.cloudflareToken` truthy일 때만:

```html
<script defer src="https://static.cloudflareinsights.com/beacon.min.js"
  data-cf-beacon={`{"token": "${site.analytics.cloudflareToken}"}`}>
</script>
```

null일 때 미삽입.

### 6. CF Web Analytics 이벤트 핸들러

BaseLayout 또는 별도 client island로 inline script:

```html
<script>
  document.addEventListener("click", (e) => {
    const target = (e.target as HTMLElement).closest("[data-event]");
    if (!target) return;
    const name = target.getAttribute("data-event");
    const label = target.getAttribute("data-label");
    // CF RUM API: window.cfBeacon?.event(name, { label });
    // RUM이 없으면 noop
    (window as any).cfBeacon?.event?.(name, label ? { label } : undefined);
  });
</script>
```

token이 null이면 핸들러 자체를 미삽입 (불필요한 listener 방지).

### 7. `/src/layouts/PostLayout.astro` 확장

BaseLayout에 다음 props 전달:

- `canonical = ${site.siteUrl}/blog/${post.category}/${post.slug}`
- `ogImage = ${site.siteUrl}/og/${post.category}/${post.slug}.png`
- `ogType = "article"`
- `structuredData`:

```js
{
  "@context": "https://schema.org",
  "@type": "Article",
  "headline": post.title,
  "description": post.summary,
  "datePublished": post.publishedAt.toISOString(),
  "dateModified": (post.updatedAt ?? post.publishedAt).toISOString(),
  "author": { "@type": "Person", "name": site.name },
  "image": `${site.siteUrl}/og/${post.category}/${post.slug}.png`,
  "url": `${site.siteUrl}/blog/${post.category}/${post.slug}`,
}
```

### 8. `/src/pages/index.astro` 확장

BaseLayout에 다음 props 전달:

- `canonical = site.siteUrl`
- `ogImage = ${site.siteUrl}/og/home.png`
- `ogType = "website"`
- `structuredData`:

```js
{
  "@context": "https://schema.org",
  "@type": "Person",
  "name": site.name,
  "url": site.siteUrl,
  "email": site.email,
  "jobTitle": "Software Engineer",
  "address": site.location,
  "sameAs": [site.social.github, site.social.linkedin, site.social.twitter].filter(Boolean),
}
```

### 9. `/src/pages/404.astro` 정리

phase 6의 인라인 `<meta name="robots" content="noindex">`를 제거하고, BaseLayout에 `noindex={true}` prop 전달로 교체.

### 10. `/package.json` audit script

scripts에 `"audit": "npm audit --audit-level=high"` 확인. **prebuild hook으로 연결하지 마라** — phase 7 AC가 막힐 수 있다. 별도 호출용으로만 둠.

### 11. astro.config.mjs sitemap 옵션 (선택)

이미 phase 1에서 `@astrojs/sitemap` integration이 추가됨. 추가 옵션 (changefreq, priority) 없이 default로 OK.

## Acceptance Criteria

```bash
npm test
npm run build
test -f dist/sitemap-index.xml
test -f dist/rss.xml
test -f dist/blog/engineering/rss.xml
ls dist/og/*.png || ls dist/og/**/*.png
grep -q 'rel="canonical"' dist/blog/engineering/thin-hook-manifest/index.html
grep -q 'application/ld+json' dist/index.html
grep -q 'application/ld+json' dist/blog/engineering/thin-hook-manifest/index.html
test -f dist/robots.txt
```

(npm audit는 phase AC 외부.)

## AC 검증 방법

위 명령 모두 exit 0이면 phase 7 status `"completed"`. 3회 이상 실패 시 `"error"` + `error_message`.

## 주의사항

- **CF Analytics token이 null이면 script + 이벤트 핸들러 둘 다 미삽입** (ADR-015 의도).
- **OG 이미지는 빌드 시점 정적 생성**. 캐시 X. 모든 빌드에서 재생성.
- **canonical은 사이트 URL 기준** (ADR-017 — duplicate content 방어).
- JSON-LD는 `<script type="application/ld+json">` 형식. 일반 `<script>` 아님.
- `npm audit`을 prebuild hook에 박지 마라. 빌드 막힘 위험. 별도 script로만.
- Pretendard ttf 폰트 로드 시 정확한 경로 확인. fontsource variable 패키지에 ttf가 없으면 별도 패키지(`@fontsource/pretendard`) 추가 고려. satori에 woff2를 넘기면 작동 안 할 수 있다.
- robots.txt는 dynamic endpoint (`/src/pages/robots.txt.ts`). public/robots.txt 정적 파일 만들지 마라 (siteUrl 변경 시 누락 위험).
- OG `[...slug].png.ts`의 `getStaticPaths`에서 홈은 `slug: 'home'`으로 매핑. URL은 `/og/home.png`.
- 빌드 후 `dist/og/` 디렉토리 존재 + 최소 1개 PNG 존재 확인.
- 4색 외 색상 추가 금지 (OG 이미지의 검은 배경은 `--color-fg` `#191F28` 사용 — UI 4색 일관).
