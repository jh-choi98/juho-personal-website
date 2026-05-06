# Phase 1: Scaffold + Build Environment

## 사전 준비

먼저 아래 문서들을 반드시 읽고 프로젝트 설계 의도를 이해하라:

- `/docs/code-architecture.md` (스택, 디렉토리 구조, 빌드 파이프라인, 디자인 토큰)
- `/docs/adr.md` (ADR-001 Astro 선택, ADR-011 4-color palette, ADR-012 Pretendard, ADR-019 보안 방어선)
- `/tasks/0-mvp/docs-diff.md` (Phase 0가 추가한 시그니처와 NPM Scripts)

이전 phase 산출물:
- `docs/data-schema.md`의 `Pure Library Functions` 섹션 (참고 — 후속 phase에서 사용)
- `docs/code-architecture.md`의 `NPM Scripts` 섹션

## 작업 내용

### 1. `/package.json`

다음 dependencies + devDependencies + scripts를 정의한다.

dependencies:
- `astro@^5`
- `@astrojs/sitemap@^3`
- `@astrojs/rss@^4`
- `tailwindcss@^4`
- `@tailwindcss/vite@^4`
- `@fontsource-variable/pretendard@^1`
- `gray-matter@^4`
- `simple-git@^3`
- `satori@^0.10`
- `@resvg/resvg-js@^2`
- `sharp@^0.33`
- `remark-gfm@^4`
- `rehype-slug@^6`
- `rehype-autolink-headings@^7`
- `rehype-external-links@^3`
- `rehype-sanitize@^6`

devDependencies:
- `vitest@^1`
- `@types/node@^22`
- `typescript@^5`

scripts (`docs/code-architecture.md`의 NPM Scripts 표와 정확히 일치해야 한다):
- `dev`, `build`, `preview`, `test`, `test:watch`, `audit`

`type: "module"` 설정.

### 2. `/astro.config.mjs`

- `@astrojs/sitemap` integration 추가
- `@tailwindcss/vite` Vite plugin 추가
- `markdown` 옵션:
  - `shikiConfig.theme: 'github-light'`
  - `remarkPlugins: [remark-gfm]`
  - `rehypePlugins`: `rehype-slug`, `[rehype-autolink-headings, { behavior: 'wrap' }]`, `[rehype-external-links, { target: '_blank', rel: ['noopener', 'noreferrer'] }]`, `rehype-sanitize`
- `site`: `'https://juho-personal-website.pages.dev'` (placeholder; phase 2에서 site config로부터 import하도록 교체)

### 3. `/tsconfig.json`

`extends`: `astro/tsconfigs/strict`. Path aliases는 추가하지 마라.

### 4. `/tailwind.config.ts`

Tailwind v4 CSS-first 패턴. content scan paths: `./src/**/*.{astro,ts,tsx,html}`. 별도 theme override 없이 `tokens.css`의 `@theme` 블록에 모든 토큰을 의존.

### 5. `/src/styles/tokens.css`

Tailwind v4 `@theme` 블록으로 디자인 토큰 정의:

```css
@import "tailwindcss";

@theme {
  --color-bg: #FFFFFF;
  --color-fg: #191F28;
  --color-muted: #6B7684;
  --color-accent: #3182F6;

  --font-sans: 'Pretendard Variable', ui-sans-serif, system-ui, sans-serif;

  --text-xs: 0.75rem;
  --text-sm: 0.875rem;
  --text-base: 1rem;
  --text-lg: 1.125rem;
  --text-xl: 1.25rem;
  --text-2xl: 1.5rem;
  --text-3xl: 1.875rem;
  --text-4xl: 2.25rem;
  --text-5xl: 3rem;
  --text-6xl: 3.75rem;
}

@layer base {
  html { font-family: var(--font-sans); color: var(--color-fg); background: var(--color-bg); }
}
```

### 6. `/src/layouts/BaseLayout.astro`

Astro component. Props:

```ts
interface Props {
  title: string;
  description: string;
  canonical?: string;
}
```

head:
- `<meta charset="utf-8">`, `<meta name="viewport" content="width=device-width, initial-scale=1">`
- `<title>{title}</title>`, `<meta name="description" content={description}>`
- `import '@fontsource-variable/pretendard'` (스크립트 영역)
- `import '../styles/tokens.css'`

body: `<slot />`.

canonical / OG / JSON-LD / RSS auto-discovery / CF analytics는 phase 7에서 추가될 예정. 지금은 기본 head만.

### 7. `/src/pages/index.astro`

BaseLayout 사용. `<h1>Hello world</h1>` 정도의 placeholder. phase 5에서 완전히 교체된다.

### 8. `.gitignore` 보완

기존 `.gitignore`에 다음이 모두 포함되어 있는지 확인 (없으면 추가):
- `node_modules/`, `dist/`, `.astro/`, `.env*`, `__pycache__/`, `tasks/**/phase*-output.json`

## Acceptance Criteria

```bash
npm install
npm run build
test -f dist/index.html
```

## AC 검증 방법

위 명령이 모두 exit 0이면 `/tasks/0-mvp/index.json`의 phase 1 status를 `"completed"`로 변경하라.
빌드 실패 / 의존성 충돌 등이 3회 이상 시도해도 풀리지 않으면 status를 `"error"`로 변경하고 사유를 `error_message`에 기록하라.

## 주의사항

- **hex 색상 값을 `tokens.css` 외부에 작성하지 마라.** Tailwind 클래스 또는 `var(--color-fg)` 같은 CSS 변수만 사용.
- **4색 외 색상을 추가하지 마라.** Code syntax highlighting (Shiki)은 예외.
- MDX 통합을 추가하지 마라 (markdown only).
- `astro.config.mjs`의 `site` URL은 phase 2에서 site config로부터 import하도록 변경된다. 지금은 placeholder string으로 OK.
- `npm install` 시 `package-lock.json`이 생성된다. 그대로 두고 commit에 포함시켜라.
- placeholder home page (`<h1>Hello world</h1>`)는 phase 5에서 완전히 교체된다. 디자인에 시간 쓰지 마라.
- placeholder 자산 파일 생성 (resume.pdf 등)은 이 phase에서 하지 마라 — phase 2 책임.
