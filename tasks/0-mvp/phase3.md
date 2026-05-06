# Phase 3: Pure Library + Vitest

## 사전 준비

문서:
- `/docs/data-schema.md` (특히 맨 뒤 `## Pure Library Functions (signatures)` 섹션 — 모든 함수의 정확한 인터페이스)
- `/docs/testing.md` (테스트 원칙, 케이스 선택 룰, fixture 위치, 모킹 금지)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물:
- `src/lib/types.ts` (Post, Heading, CategoryMeta, ExternalRepo 등)
- `src/config/site.ts`
- `src/content.config.ts` (loader는 빈 placeholder)
- `package.json` (vitest dep 확인)

## 작업 내용

### 1. `/src/lib/parse-markdown.ts`

`docs/data-schema.md`의 시그니처를 정확히 따라 함수 구현:

- `parseFrontmatter(raw)` — `gray-matter` 호출, `{ data, body }` 반환
- `extractH1(body)` — 첫 `# Title` 추출, **markdown 포맷팅 strip 안 함** (raw 텍스트), 양쪽 공백 trim, 없으면 `null`
- `extractFirstBlockquote(body)` — 본문 어디서든 첫 `> ` 라인 (연속된 `> ` 멀티라인은 space-join하여 한 문자열로). 없으면 `null`
- `extractFirstParagraph(body, max)` — 첫 paragraph (heading/blockquote/list 제외). max 초과 시 ellipsis (`…`, U+2026) truncate
- `rewriteInternalLink(href, ctx)` 규칙:
  - 외부 (http://, https://) → 원본 유지
  - `mailto:`, `tel:` → 원본 유지
  - 절대 경로 (`/...`) → 원본 유지
  - subdir 포함 (`sub/foo.md`) → 원본 유지 (graceful)
  - flat `*.md` 상대 링크 → `/blog/{ctx.sourceCategory}/{slug}` (slug = 파일명에서 `.md` 제거)
  - anchor 보존 (`other.md#sec` → `/blog/{cat}/other#sec`)
- `rewriteImage(src, ctx)` 규칙:
  - `.svg` 확장자 (대소문자 무관) → `{ src, refused: true }`
  - 외부 (http://, https://) → 원본 유지
  - 상대 경로 (.png/.jpg/.jpeg/.webp/.gif) → `{ src: '/img/{repoSlug}/{filename}' }` 형식 (repoSlug는 `ctx.repoUrl`에서 추출, filename은 src의 basename)

### 2. `/src/lib/content-loader.ts`

`normalizePost(input, defaults, gitMeta)`:

- `NormalizeInput` 형태: `{ path, slug, category, source, frontmatter, body }`
- `NormalizeDefaults` 형태: `{ defaultTags: string[] }`
- `GitMeta`: `{ firstCommit: Date; lastCommit: Date }` 또는 `null`
- 우선순위 적용:
  - `title`: `frontmatter.title` → `extractH1(body)` → 누락 시 `throw new Error("Post missing title: " + input.path)`
  - `summary`: `frontmatter.description` → `extractFirstBlockquote(body)` → `extractFirstParagraph(body, 80)`
  - `publishedAt`: `frontmatter.date` → `gitMeta?.firstCommit` → 누락 시 throw
  - `updatedAt`: `frontmatter.updated` → `gitMeta?.lastCommit`. publishedAt과 같으면 `null`
  - `tags`: `[...(frontmatter.tags ?? []), ...defaults.defaultTags]` de-dup, 입력 순서 보존
  - `readingTime`: `body` 단어 수 / 200, `Math.ceil`. 최소 1.
- **draft 필터링은 하지 마라**. `draft: true`도 그대로 통과시킴 (loader 레벨에서 filter됨).
- `body`, `html`, `headings`, `editUrl`은 호출자가 채워서 넘겨주거나 normalize에서 통과만 — phase 4에서 통합 처리.

### 3. `/src/lib/git-meta.ts`

`extractGitDates(filepath, repoDir)`:

- `simple-git`의 `git({ baseDir: repoDir }).log({ file: filepath, format: { hash: '%H', date: '%aI' } })` 류로 commit 목록 추출
- 첫 commit (시간 오름차순 첫번째), 마지막 commit (가장 최근) 추출
- 파일이 git history에 없거나 commit 0개면 `null` 반환 (graceful)
- 1 commit만 있으면 first === last (둘 다 같은 Date 객체 또는 같은 값을 가진 새 Date)

### 4. `/src/lib/__fixtures__/`

다음 fixture 파일들 생성 (각각 매우 작게):

- `h1-only.md`: `# Hello\n\nbody.\n`
- `h1-and-blockquote.md`: `# Hello\n\n> Summary line.\n\nbody.\n`
- `h1-and-multiline-blockquote.md`: `# Hello\n\n> Line one\n> Line two\n\nbody.\n`
- `no-h1.md`: `Just body, no heading.\n`
- `multiple-h1.md`: `# First\n\nbody\n\n# Second\n\nmore.\n`
- `with-frontmatter.md`: `---\ntitle: From FM\ndescription: From FM desc\n---\n\n# Different H1\n\n> Different blockquote.\n`
- `body-with-internal-link.md`: `# Hello\n\nSee [other](other-pattern.md) and [anchor](other.md#sec).\n`
- `body-with-svg-image.md`: `# Hello\n\n![icon](icon.svg)\n`
- `body-with-png-image.md`: `# Hello\n\n![photo](photo.png)\n`

### 5. `/src/lib/parse-markdown.test.ts`

vitest 테스트:

- `extractH1`: golden / 여러 H1 (첫 번째) / 없음 → null / 양쪽 공백 trim / 같은 입력 두 번 호출 idempotency
- `extractFirstBlockquote`: H1 직후 / 본문 중간 / 없음 → null / 멀티라인 space-join
- `extractFirstParagraph`: golden / max 초과 시 truncate + 끝에 `…` / 빈 body → `""` / heading만 있는 body → `""`
- `rewriteInternalLink`: relative `*.md` → `/blog/{cat}/...` / anchor 보존 / external http(s) 원본 / mailto: 원본 / 절대 경로 원본 / subdir `sub/foo.md` 원본
- `rewriteImage`: `.png` `.jpg` `.jpeg` `.webp` `.gif` 모두 사이트 URL로 rewrite / `.svg` (대문자/소문자 모두) → refused / 외부 URL 원본

### 6. `/src/lib/content-loader.test.ts`

`normalizePost`:

- frontmatter title/description 우선
- frontmatter 없을 때 H1 + blockquote 사용
- title 누락 (frontmatter X, H1 X) → throw
- frontmatter.date 없고 gitMeta.firstCommit 있을 때 폴백
- tags 머지 + de-dup (frontmatter `["a", "b"]` + defaults `["b", "c"]` → `["a", "b", "c"]`)
- updatedAt === publishedAt → null
- `draft: true`도 normalize 통과 (예외 X)
- frontmatter.date / gitMeta 둘 다 없으면 throw

### 7. `/src/lib/git-meta.test.ts`

- 임시 디렉토리에 `git init` → 파일 생성 → 첫 commit → 같은 파일 수정 → 두 번째 commit → `extractGitDates` → `firstCommit < lastCommit` 검증
- 1 commit만 → `firstCommit === lastCommit`
- git에 없는 파일 → `null`

**원칙**: 실제 simple-git, 실제 fs, 실제 임시 디렉토리. 모킹 X. 임시 디렉토리는 `node:os.tmpdir()` + `node:fs.rmSync(dir, { recursive: true })`로 cleanup.

### 8. `/vitest.config.ts`

루트 config. Astro/Vite 기본 설정 사용. 가장 단순한 형태:

```ts
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
```

### 9. `/package.json` scripts 확인

phase 1에서 정의된 `test: "vitest run"`, `test:watch: "vitest"`가 정확한지 검증.

## Acceptance Criteria

```bash
npm test
npm run build
```

모든 단위 테스트 통과 + 빌드 통과.

## AC 검증 방법

위 두 명령 모두 exit 0이면 phase 3 status를 `"completed"`로 변경.
테스트 실패 / 빌드 실패가 3회 이상 시도해도 풀리지 않으면 `"error"` + `error_message` 기록.

## 주의사항

- **모킹 금지** (`docs/testing.md` 명시). git, fs, network 모두 실제 호출.
- 테스트 파일은 모듈 옆에 (`*.test.ts`). `__tests__/` 폴더 X.
- Fixture 파일들은 매우 작게 — 케이스 의도가 한 눈에 보여야 한다.
- `extractH1`은 markdown 포맷팅을 strip하지 *마라* (T-1 결정 — raw 유지).
- `rewriteInternalLink`은 subdir 발견 시 원본 유지 (T-4 결정 — graceful).
- `normalizePost`의 draft 필터링은 *여기서 하지 마라* (T-5 결정 — loader 책임).
- `extractGitDates`는 파일이 git에 없으면 null (T-6 결정 — graceful, frontmatter 폴백).
- 시그니처는 `docs/data-schema.md`의 `Pure Library Functions` 섹션과 정확히 일치해야 한다. 변경 X.
- 임시 git 테스트는 cleanup 필수. 테스트 종료 후 디렉토리 잔존 X.
