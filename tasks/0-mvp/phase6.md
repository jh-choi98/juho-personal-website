# Phase 6: Blog Routes + 404

## 사전 준비

문서:
- `/docs/flow.md` (특히 `/blog`, `/blog/{category}`, `/blog/{category}/{slug}` hierarchy + glog 페이지의 footer 구조)
- `/docs/data-schema.md`
- `/docs/adr.md` (ADR-006 1-level category, ADR-017 canonical, ADR-023 chip threshold)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물 (반드시 코드 읽고 일관성 유지):
- `src/components/PostCard.astro` (phase 5에서 생성)
- `src/components/Header.astro`, `Footer.astro`, `SocialIcons.astro`
- `src/layouts/BaseLayout.astro`
- `src/content.config.ts` (populated)
- `src/config/site.ts`
- `src/lib/types.ts`

## 작업 내용

### 1. `/src/pages/blog/index.astro`

- `getCollection("posts")` → `publishedAt` desc 정렬
- 페이지 헤더: title `"Writing"`, description `"Notes from building software."` (인라인 string OK; site config에 새 필드 추가 X)
- `<CategoryChips posts={posts} />` (active categories ≥ 2일 때만 자동 렌더)
- 카드 list: `<PostCard post={p} />` per post
- BaseLayout에 `canonical={\`${site.siteUrl}/blog\`}`, `title="Writing"`, `description="..."` 전달

### 2. `/src/components/CategoryChips.astro`

props:
```ts
interface Props {
  posts: Post[];
  activeCategory?: string;   // /blog 인덱스에서는 undefined (= "All"), 카테고리 페이지에서는 해당 slug
}
```

동작:
- posts에서 unique categories 추출
- **active category 수가 < 2이면 `null` 반환** (ADR-023)
- ≥ 2이면 chips 렌더:
  - "All" chip: `/blog`로 link. activeCategory가 undefined일 때 active 시각 강조.
  - 각 카테고리 chip: site.categories[slug].displayName 표시. `/blog/{slug}`로 link. activeCategory와 일치 시 active 강조.
- 시각: 작은 pill, accent 색상으로 active 표시.

### 3. `/src/pages/blog/[category]/index.astro`

- `getStaticPaths()`: `Object.keys(site.categories).map(slug => ({ params: { category: slug } }))`
- 빌드 시 해당 category로 collection 필터:
  - `getCollection("posts", p => p.data.category === category)` → `publishedAt` desc 정렬
- 페이지 헤더: `site.categories[category].displayName` + description
- `<CategoryChips posts={allPosts} activeCategory={category} />` (allPosts = 전체)
- `<PostCard />` list
- canonical: `${site.siteUrl}/blog/${category}`

### 4. `/src/pages/blog/[category]/[slug].astro`

- `getStaticPaths()`: 모든 post를 `{ params: { category: p.data.category, slug: p.data.slug }, props: { post: p } }`로 매핑
- `<PostLayout post={post} />` 사용

### 5. `/src/layouts/PostLayout.astro`

BaseLayout extend. 구조 (위에서 아래로):

1. `<Header />`
2. breadcrumb: `<a href="/">{site.name}</a> / <a href="/blog/{category}">{categoryDisplayName}</a>`
3. `<h1>{post.title}</h1>`
4. `<PostMeta post={post} />` — date · updated (있을 때) · readingTime · tags
5. `<article>` post 본문 — Astro의 `<Content />` 또는 `set:html={post.html}` 사용. 본문은 phase 4에서 처리된 sanitized markdown.
6. `<TableOfContents headings={post.headings} />` — 우측 sticky (CSS), H2 ≥ 3일 때만
7. `<Toolbar post={post} />` — Share + Edit on GitHub
8. `<AuthorCard />`
9. `<PrevNext post={post} posts={sameCategoryPosts} />`
10. `<Subscribe category={post.category} />`
11. `<Footer />`

BaseLayout에 `canonical={\`${site.siteUrl}/blog/${post.category}/${post.slug}\`}` 전달. 추가 props (OG image URL 등)는 phase 7에서.

### 6. `/src/components/PostMeta.astro`

- 카테고리 (link to `/blog/{category}`, 작게)
- 발행일 (`Mar 12, 2026` 형식)
- 업데이트일 (있을 때만, "Updated {date}" 형식, muted)
- 읽기시간 (`{N} min read`, muted)
- 태그 list (small chips)

### 7. `/src/components/AuthorCard.astro`

- 이름 (`site.name`)
- 짧은 bio (`site.tagline` 재사용)
- Resume 링크 (`data-event="resume_download"`)
- `<SocialIcons />` (null 체크)
- *얼굴/사진 X* (ADR)

### 8. `/src/components/PrevNext.astro`

props: `post: Post`, `posts: Post[]` (same category, publishedAt desc 정렬됨)

- posts 배열에서 currentPost의 index 찾기
- 이전 (`index + 1`, 더 오래된 글) / 다음 (`index - 1`, 더 새로운 글)
- 첫 글이면 prev null, 마지막 글이면 next null
- 한쪽이 null이면 그쪽 컬럼 비워둠 (전체 미렌더 X)

### 9. `/src/components/TableOfContents.astro`

props: `headings: Heading[]`

- `headings.filter(h => h.depth === 2).length < 3`이면 `null` 반환
- 우측 sticky list. CSS: `position: sticky; top: ...`. desktop only (모바일에선 hidden).
- 각 항목 `<a href="#{slug}">{text}</a>`

### 10. `/src/components/Subscribe.astro`

props: `category?: string`

- "Subscribe via RSS" 링크 → `category` 있으면 `/blog/{category}/rss.xml`, 없으면 `/rss.xml`
- Twitter follow 링크 (`site.social.twitter` truthy일 때만)

### 11. `/src/components/Toolbar.astro`

props: `post: Post`

- "Share on Twitter" → `https://twitter.com/intent/tweet?url=${encodeURIComponent(canonical)}&text=${encodeURIComponent(title)}` (small text link)
- "Share on LinkedIn" → `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonical)}` (small)
- "Edit on GitHub" → `post.editUrl`
- 모두 `target="_blank" rel="noopener noreferrer"` + `data-event="external_post_click"` + `data-label`
- canonical = `${site.siteUrl}/blog/${post.category}/${post.slug}`

### 12. `/src/pages/404.astro`

- BaseLayout 사용. 추가 props로 `noindex: true` (BaseLayout이 phase 7에서 처리하지만, 지금은 head에 직접 `<meta name="robots" content="noindex">` 인라인 추가 — phase 7 BaseLayout 확장 시 props로 옮김)
- 짧은 메시지: "This page doesn't exist."
- 홈 링크
- 최근 글 3편 (`<PostCard />`)

## Acceptance Criteria

```bash
npm run build
test -f dist/blog/index.html
test -f dist/blog/engineering/index.html
test -f dist/blog/engineering/thin-hook-manifest/index.html
test -f dist/404.html
grep -q 'noindex' dist/404.html
```

## AC 검증 방법

위 명령 모두 exit 0이면 phase 6 status `"completed"`. 3회 이상 실패 시 `"error"` + `error_message`.

## 주의사항

- **CategoryChips는 active category ≥ 2일 때만 렌더** (ADR-023). 1개일 때 `null`.
- **ToC는 H2 ≥ 3일 때만 렌더**. 짧은 글은 ToC 없음.
- AuthorCard에 사진/얼굴 X (ADR).
- canonical link는 phase 7에서 BaseLayout에 정식 추가. 이 phase에선 BaseLayout에 prop으로 전달만 — head 출력은 phase 7에서.
- 4색 외 색상 추가 금지.
- 외부 링크 모두 `target="_blank" rel="noopener noreferrer"` (rehype-external-links가 markdown 본문 자동 처리, 컴포넌트 직접 작성 `<a>`는 수동).
- `set:html={post.html}` 사용 시 phase 4에서 이미 sanitized된 결과를 사용해야 한다. raw body를 통과시키지 마라.
- `404.astro`의 noindex meta는 인라인. phase 7에서 BaseLayout props로 정리.
