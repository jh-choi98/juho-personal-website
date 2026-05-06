# Phase 2: Data Types + Site Config

## 사전 준비

문서:
- `/docs/data-schema.md` (모든 type 정의 — Post, SiteConfig, CategoryMeta, Experience, Education, Project, ExternalRepo, Heading)
- `/docs/code-architecture.md` (decoupling 원칙, site config의 위치)
- `/docs/adr.md` (ADR-006 1-level category, ADR-007 category meta in site config, ADR-008 content/ 위치)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물:
- `package.json` (deps 확인)
- `astro.config.mjs` (site URL placeholder)
- `src/layouts/BaseLayout.astro`
- `tsconfig.json`

## 작업 내용

### 1. `/src/lib/types.ts`

`docs/data-schema.md`의 모든 type을 정의/export:

- `Heading`
- `Post`
- `CategoryMeta`
- `ExternalRepo`
- `Experience`, `Education`, `Project`
- `SiteConfig`

`Post`는 `body`, `html`, `headings`, `editUrl` 필드를 모두 포함. `publishedAt: Date`, `updatedAt: Date | null`.

### 2. `/src/config/site.ts`

`SiteConfig` 형태의 단일 export `site`. 정확히 다음 placeholder로:

```ts
import type { SiteConfig } from "../lib/types";

export const site: SiteConfig = {
  name: "Juho Choi",
  email: "your.email@example.com",
  location: "City, Country",
  workStatus: "Open to NA SWE roles",
  social: {
    github: "https://github.com/jh-choi98",
    linkedin: null,
    twitter: null,
  },
  tagline: "I build the systems that make AI agents reliable in production.",
  taglineSecondary: null,
  experience: [],
  education: [],
  projects: [],
  categories: {
    engineering: {
      slug: "engineering",
      displayName: "Engineering",
      description: "Engineering notes on AI agents, harness design, and developer tools.",
    },
  },
  externalRepos: [
    {
      url: "https://github.com/jh-choi98/harness-patterns",
      category: "engineering",
      defaultTags: ["ai-ml", "agent-harness", "patterns"],
    },
  ],
  siteUrl: "https://juho-personal-website.pages.dev",
  siteRepoUrl: "https://github.com/jh-choi98/juho-personal-website",
  resumePdfPath: "/resume.pdf",
  analytics: { cloudflareToken: null },
};
```

### 3. `/src/content.config.ts`

Astro v5 content collection 정의:

```ts
import { defineCollection, z } from "astro:content";

const posts = defineCollection({
  loader: async () => [],   // phase 4에서 채움
  schema: z.object({
    slug: z.string(),
    category: z.string(),
    source: z.enum(["local", "harness-patterns"]),
    title: z.string(),
    summary: z.string(),
    tags: z.array(z.string()),
    publishedAt: z.coerce.date(),
    updatedAt: z.coerce.date().nullable(),
    readingTime: z.number(),
    body: z.string(),
    html: z.string(),
    headings: z.array(z.object({
      depth: z.number(),
      text: z.string(),
      slug: z.string(),
    })),
    editUrl: z.string().url(),
  }),
});

export const collections = { posts };
```

### 4. `/astro.config.mjs` 업데이트

phase 1의 `site` placeholder를 site config에서 import하도록 교체:

```js
import { site as siteConfig } from "./src/config/site.ts";
// ...
export default defineConfig({
  site: siteConfig.siteUrl,
  // ... 나머지 phase 1 설정 그대로
});
```

### 5. `/public/resume.pdf`

placeholder PDF 한 페이지. 다음 명령으로 생성:

```bash
mkdir -p public
printf '%%PDF-1.4\n%%%%EOF' > public/resume.pdf
```

(빌드 통과를 위한 dummy. 사용자가 나중에 실제 PDF로 교체.)

### 6. `/content/.gitkeep`

빈 `content/` 디렉토리 보존:

```bash
mkdir -p content
touch content/.gitkeep
```

## Acceptance Criteria

```bash
npm run build
test -f dist/resume.pdf
test -f src/config/site.ts
test -f src/content.config.ts
test -f src/lib/types.ts
test -f content/.gitkeep
```

## AC 검증 방법

위 명령 모두 exit 0이면 phase 2 status를 `"completed"`로 변경.
3회 이상 빌드 실패 시 `"error"`로 변경 + `error_message` 기록.

## 주의사항

- placeholder 형식 일관 유지: `your.email@example.com`, `City, Country`. 다른 placeholder 형식 쓰지 마라.
- `categories.engineering.description`은 정확히 `"Engineering notes on AI agents, harness design, and developer tools."`로 (γ-결정).
- `posts` collection 이름 고정. 후속 phase에서 `getCollection("posts")`로 호출한다. 이름 변경 X.
- Zod schema는 `Post` type의 *모든* 필드를 포함해야 한다. 누락 시 phase 4에서 빌드 실패.
- placeholder PDF는 invalid한 PDF지만 정적 자산으로 빌드 통과는 한다. 정상.
- 컴포넌트나 페이지 작성 X — 이 phase는 데이터/타입/config만.
