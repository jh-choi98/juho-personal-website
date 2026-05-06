# Phase 0: Docs Refinement

## 사전 준비

먼저 아래 문서들을 반드시 읽고 프로젝트의 전체 아키텍처와 설계 의도를 완전히 이해하라:

- `/docs/prd.md`
- `/docs/flow.md`
- `/docs/data-schema.md`
- `/docs/code-architecture.md`
- `/docs/adr.md`
- `/docs/testing.md`

이 phase는 docs 보완 단계이므로 이전 phase 산출물은 없다.

## 작업 내용

다음 세 docs 파일에 추가/보완을 가한다. **기존 내용을 *수정/삭제*하지 마라**. *추가*만 한다.

### 1. `/docs/testing.md` 보완

`## Tooling` 섹션에 다음 두 항목이 명시되도록 보완하라:

- Fixture 폴더 위치는 `src/lib/__fixtures__/`로 고정.
- `package.json`의 `scripts`에 다음 두 항목을 등록한다:
  - `"test": "vitest run"`
  - `"test:watch": "vitest"`

### 2. `/docs/data-schema.md` 시그니처 추가

문서 *맨 뒤*에 새 섹션 `## Pure Library Functions (signatures)`를 추가하라. 다음 시그니처를 정확히 명시:

```ts
// src/lib/parse-markdown.ts
export function parseFrontmatter(raw: string): { data: Record<string, unknown>; body: string }
export function extractH1(body: string): string | null
export function extractFirstBlockquote(body: string): string | null
export function extractFirstParagraph(body: string, max: number): string
export function rewriteInternalLink(href: string, ctx: { sourceCategory: string }): string
export function rewriteImage(src: string, ctx: { repoUrl: string; sourcePath: string }): { src: string; refused?: true }

// src/lib/content-loader.ts
export function normalizePost(input: NormalizeInput, defaults: NormalizeDefaults, gitMeta: GitMeta | null): Post

// src/lib/git-meta.ts
export async function extractGitDates(filepath: string, repoDir: string): Promise<{ firstCommit: Date; lastCommit: Date } | null>
```

각 함수의 작동 규칙도 한 줄씩 적어라:

- `extractH1` — 첫 H1을 raw text로 반환 (markdown 포맷팅 strip 안 함). 없으면 null.
- `extractFirstBlockquote` — 본문 *어디서든* 첫 blockquote, 멀티라인은 space-join. 없으면 null.
- `extractFirstParagraph` — 첫 paragraph; max 초과 시 ellipsis truncate.
- `rewriteInternalLink` — `*.md` 상대 링크를 `/blog/{sourceCategory}/{slug}`로 변환. anchor 보존. 외부/mailto/절대 경로는 원본 유지. subdir는 graceful하게 원본 유지.
- `rewriteImage` — SVG는 `{ refused: true }`로 거부. 그 외(.png/.jpg/.jpeg/.webp/.gif)는 사이트 public URL로 rewrite. 외부 http(s)는 원본 유지.
- `normalizePost` — frontmatter > H1+blockquote > body 우선순위. title 누락 시 throw. tags는 (frontmatter.tags ∪ defaults.defaultTags) de-dup. updatedAt === publishedAt이면 null. draft 필터링은 여기서 하지 말 것 (loader 레벨).
- `extractGitDates` — 파일이 git에 없으면 null (graceful, frontmatter 폴백).

`NormalizeInput`, `NormalizeDefaults`, `GitMeta` 타입은 phase 3에서 구체화될 placeholder로 남겨두라 (이 문서에 형태만 한 줄씩 메모: 예 `NormalizeInput = { path, slug, category, source, frontmatter, body }`).

### 3. `/docs/code-architecture.md`에 NPM Scripts 추가

`## Stack` 섹션 바로 뒤에 새 섹션 `## NPM Scripts`를 추가하라:

| Script | Purpose |
|---|---|
| `npm run dev` | Astro dev server |
| `npm run build` | Production build (`astro build`) |
| `npm run preview` | Serve `dist/` for verification |
| `npm test` | Run vitest once |
| `npm run test:watch` | vitest watch mode |
| `npm run audit` | `npm audit --audit-level=high` (CI gate) |

## Acceptance Criteria

```bash
grep -q "Pure Library Functions" docs/data-schema.md
grep -q "NPM Scripts" docs/code-architecture.md
grep -q "__fixtures__" docs/testing.md
grep -q "vitest run" docs/testing.md
```

## AC 검증 방법

위 grep 명령을 모두 실행하라. 모두 exit 0이면 `/tasks/0-mvp/index.json`의 phase 0 status를 `"completed"`로 변경하라.
수정 3회 이상 시도해도 통과하지 못하면 status를 `"error"`로 변경하고 `error_message` 필드에 실패 사유를 기록하라.

## 주의사항

- 기존 docs 내용을 *삭제*하거나 *대규모 수정*하지 마라. 명시된 섹션만 *추가*하라.
- `data-schema.md`의 기존 `Post`, `SiteConfig`, `CategoryMeta`, `Experience`, `Education`, `Project`, `ExternalRepo` 타입 정의를 변경하지 마라.
- `testing.md`의 Principles, Scope, Workflow, Case Selection, Fixtures 섹션의 기존 텍스트를 변경하지 마라.
- 시그니처는 코드 블록 (```ts) 안에 명시하라. 후속 phase에서 grep으로 찾아 검증할 수 있어야 한다.
- 코드를 작성하지 마라. 이 phase는 docs만 다룬다.
