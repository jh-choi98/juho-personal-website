# Phase 5: Home Page + Components

## 사전 준비

문서:
- `/docs/flow.md` (특히 페이지별 정보 hierarchy의 `/` 섹션, CTA 위계, 분석 이벤트 정의)
- `/docs/data-schema.md` (SiteConfig 모든 필드)
- `/docs/adr.md` (ADR-011 색상 사용 룰, ADR-024 email obfuscation)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물:
- `src/config/site.ts` (placeholder data)
- `src/content.config.ts` (collection populated by phase 4)
- `src/layouts/BaseLayout.astro`
- `src/styles/tokens.css`
- `src/lib/types.ts`

## 작업 내용

홈은 단일 페이지 스크롤. 다음 컴포넌트들을 생성하고 `/src/pages/index.astro`에서 조립.

### 1. `/src/components/Header.astro`

미니멀 nav. 좌측 site name 텍스트 (홈 링크), 우측 "Blog" 링크 한 개. 토스 톤 — 화려한 nav 만들지 마라.

### 2. `/src/components/Hero.astro`

- `<h1>` site.name (가장 큰 display type)
- `<p>` site.tagline (큰 본문)
- site.taglineSecondary가 truthy면 작은 보조 줄로 추가
- 위치 + status 라인: `{location} · {workStatus}` (`--color-muted`)
- CTA 영역:
  - **Resume PDF** (primary, 강조 — 진한 배경 또는 outlined): `<a href={site.resumePdfPath} download data-event="resume_download">Resume</a>`
  - GitHub / LinkedIn / Twitter 아이콘 (null 체크 후 렌더). 각 `data-event="social_click" data-label="github|linkedin|twitter"`.

### 3. `/src/components/ExperienceList.astro`

- `site.experience.length === 0`이면 *섹션 자체를 렌더하지 마라* (placeholder 노출 금지)
- per item:
  - company (companyUrl 있으면 `<a target="_blank" rel="noopener noreferrer">`)
  - role
  - period (`--color-muted`)
  - impact 배열 → bullet list (각 한 줄)

### 4. `/src/components/EducationList.astro`

- 빈 배열이면 섹션 미렌더
- per item: school, degree, period (muted), notes (있을 때)

### 5. `/src/components/ProjectList.astro`

- 빈 배열이면 섹션 미렌더
- 카드 그리드 (responsive grid). per card:
  - thumbnail (있으면 `<img>`. 없으면 typography placeholder — 첫 글자 큰 정사각형, accent 색상으로)
  - name (heading)
  - description
  - stack tags (small chips)
  - 카드 자체가 클릭 가능: 우선순위 `links.demo > links.github > links.post`
  - `data-event="external_post_click" data-label={name}`
  - 외부 링크: `target="_blank" rel="noopener noreferrer"`

### 6. `/src/components/RecentWriting.astro`

- `getCollection("posts")` 호출
- `publishedAt` desc 정렬, 최신 3편 추출
- 각 글에 `<PostCard />` 사용
- 섹션 끝에 "All posts →" 링크 → `/blog`

### 7. `/src/components/PostCard.astro`

phase 6에서도 reuse. props: `post: Post`. 형태:

- 카테고리 라벨 (small, muted, link to `/blog/{category}`)
- 제목 (bold, link to `/blog/{category}/{slug}`)
- summary (`line-clamp-2`)
- 날짜 (formatted: `Mar 12, 2026`)
- 읽기시간 (`{N} min read`)
- 태그 (small, optional)

### 8. `/src/components/Contact.astro`

- 한 줄 메시지: "The fastest way to reach me is email."
- `<EmailLink />` 컴포넌트 사용 (다음 항목)
- 소셜 아이콘 (null 체크)

### 9. `/src/components/EmailLink.astro` (이메일 obfuscation)

이메일을 클라이언트에서 렌더. 인라인 script 사용:

```astro
---
import { site } from "../config/site";
const [local, domain] = site.email.split("@");
---
<span data-email-local={local} data-email-domain={domain} data-event="email_click">
  Loading email…
</span>
<script>
  document.querySelectorAll<HTMLElement>("[data-email-local]").forEach((el) => {
    const local = el.dataset.emailLocal;
    const domain = el.dataset.emailDomain;
    if (!local || !domain) return;
    const a = document.createElement("a");
    a.href = `mailto:${local}@${domain}`;
    a.textContent = `${local}@${domain}`;
    a.addEventListener("click", () => {
      navigator.clipboard?.writeText(`${local}@${domain}`);
    });
    el.replaceWith(a);
  });
</script>
```

(동작이 위와 동등하면 다른 형식 가능. 단, 평문 이메일이 HTML soruce에 직접 노출되어선 안 된다.)

### 10. `/src/components/Footer.astro`

- `© {currentYear} {site.name}`
- "Built with Astro · " + `siteRepoUrl` 링크 (Source)
- Resume 작은 링크 한 번 더 (`data-event="resume_download"`)

### 11. `/src/components/SocialIcons.astro`

GitHub / LinkedIn / Twitter 인라인 SVG. 색상은 `currentColor`로 처리해서 부모 클래스가 색상 결정. 각 SVG는 small (24px) viewbox. 외부 SVG 라이브러리 의존 X — 직접 인라인.

### 12. `/src/pages/index.astro`

BaseLayout 사용:

```astro
---
import BaseLayout from "../layouts/BaseLayout.astro";
import Header from "../components/Header.astro";
import Hero from "../components/Hero.astro";
import ExperienceList from "../components/ExperienceList.astro";
import EducationList from "../components/EducationList.astro";
import ProjectList from "../components/ProjectList.astro";
import RecentWriting from "../components/RecentWriting.astro";
import Contact from "../components/Contact.astro";
import Footer from "../components/Footer.astro";
import { site } from "../config/site";
---
<BaseLayout title={site.name} description={site.tagline}>
  <Header />
  <Hero />
  <ExperienceList />
  <EducationList />
  <ProjectList />
  <RecentWriting />
  <Contact />
  <Footer />
</BaseLayout>
```

phase 1의 placeholder home page는 완전 교체.

## Acceptance Criteria

```bash
npm run build
test -f dist/index.html
grep -q 'data-event="resume_download"' dist/index.html
grep -q 'Open to NA SWE roles' dist/index.html
```

(`external_post_click` 또는 experience 관련 grep은 빈 배열이라 통과 안 될 수 있음 — AC에 포함시키지 마라.)

## AC 검증 방법

위 명령 모두 exit 0이면 phase 5 status `"completed"`. 3회 이상 실패 시 `"error"` + `error_message` 기록.

## 주의사항

- **hex 값 직접 사용 금지** — `tokens.css`의 CSS 변수 또는 Tailwind 클래스만.
- **4색 외 색상 추가 금지**.
- 보조 정보 (날짜, period, location, meta)는 `--color-muted`. 본문은 `--color-fg`. 링크/CTA만 `--color-accent`.
- **빈 배열 섹션은 렌더하지 마라** — placeholder ("No experience yet" 같은) 노출 금지.
- 이메일 평문 노출 금지 (`<a href="mailto:...">` 직접 X). EmailLink obfuscation 사용.
- 사진/얼굴 X (Hero, AuthorCard 모두) — ADR.
- placeholder data를 그대로 두라 — 사용자가 site config에 진짜 정보 채울 예정.
- `external_post_click` 이벤트는 ProjectList에. RecentWriting의 PostCard는 사이트 내부 링크라 이 이벤트 X.
- 외부 링크 모두 `target="_blank" rel="noopener noreferrer"`.
- console.log / debug print 남기지 마라.
