# Phase 4: Astro Content Collection + External Repo Loader

## 사전 준비

문서:
- `/docs/code-architecture.md` (특히 Build Pipeline + Decoupling Boundaries 섹션)
- `/docs/adr.md` (ADR-004 git clone, ADR-005 frontmatter optional, ADR-019 보안 — `.git` 삭제 + SVG 거부, ADR-020 loud failure)
- `/tasks/0-mvp/docs-diff.md`

이전 phase 산출물 (반드시 코드 읽고 시그니처 파악):
- `src/lib/parse-markdown.ts` — pure 함수들 모두 구현됨
- `src/lib/content-loader.ts` — `normalizePost` 구현됨
- `src/lib/git-meta.ts` — `extractGitDates` 구현됨
- `src/lib/types.ts`, `src/config/site.ts`, `src/content.config.ts` (loader는 빈 placeholder)

## 작업 내용

### 1. `/src/lib/content-loader.ts` 확장

기존 `normalizePost`은 유지하고, 다음 두 loader 함수를 추가:

```ts
import type { Post, ExternalRepo } from "./types";

export async function loadLocalPosts(rootDir: string, siteRepoUrl: string): Promise<Post[]>
export async function loadRemotePosts(repo: ExternalRepo): Promise<Post[]>
```

#### `loadLocalPosts(rootDir, siteRepoUrl)`

- `{rootDir}/{category}/*.md` 패턴으로 glob (Node `fs.readdir` 재귀)
- 각 파일:
  1. `fs.readFile`
  2. `parseFrontmatter` → `{ data, body }`
  3. `extractGitDates(absolutePath, repoRoot)` (repoRoot = process.cwd())
  4. `normalizePost({ path, slug: basename without .md, category, source: 'local', frontmatter: data, body }, { defaultTags: [] }, gitMeta)`
  5. `body`의 마크다운에서 internal link/image rewrite는 *마크다운 렌더 시점*에 처리됨 (Astro 컨텐츠 콜렉션의 transform). 단순화: 이 phase에서는 `html` 필드를 빈 문자열 또는 raw body로 두고, 렌더링 시점에 Astro의 markdown 파이프라인에 맡긴다.
  6. `editUrl` = `${siteRepoUrl}/edit/main/${rootDir}/${category}/${file}`
  7. `headings` 추출: H2 라인을 정규식으로 찾아서 `{ depth: 2, text, slug: kebab-case(text) }` 배열 생성. (간단한 추출. rehype-slug과 일치하도록 slug는 lowercase + non-alphanumeric → '-')
- `frontmatter.draft === true`인 글은 결과에서 *제외*

#### `loadRemotePosts(repo)`

- 임시 디렉토리: `path.join(os.tmpdir(), \`clone-${repoSlug}-${randomId}\`)`. `repoSlug` = repo.url에서 owner/name 추출하여 `${owner}-${name}` 형태.
- `simpleGit().clone(repo.url, tmpDir, { '--depth': null })` — full history 필요 (git-meta용)
- 파일 처리:
  - 모든 *.md 파일 (재귀). 단, 다음은 skip:
    - 대문자 시작 파일 (예: `README.md`, `CLAUDE.md`)
    - underscore 시작 파일 (예: `_template.md`)
  - 즉 lowercase 시작이면서 underscore가 아닌 .md만.
  - 각 파일 처리 절차는 local과 동일하되:
    - `category` = `repo.category`
    - `source` = `'harness-patterns'` (현재 외부 레포가 하나라 enum literal)
    - `editUrl` = `${repo.url}/edit/main/${relativePath}`
    - `extractGitDates(absolutePath, tmpDir)` 사용 (tmpDir이 repoDir)
    - `defaults.defaultTags` = `repo.defaultTags`
- 본문 markdown 안의 이미지 처리:
  - 모든 `![alt](src)` 패턴에 대해 `rewriteImage(src, { repoUrl: repo.url, sourcePath: relativePath })` 적용
  - 결과가 `{ refused: true }`이면 → `throw new Error(\`SVG image refused: ${src} in ${relativePath}\`)`
  - 그 외 (relative png/jpg/etc) → 빌드 시점에 raw GitHub URL에서 fetch:
    - `https://raw.githubusercontent.com/${owner}/${name}/main/${dir-of-source-path}/${imgSrc}`
    - `public/img/{repoSlug}/{flat-imageName}`로 저장 (디렉토리 없으면 생성)
    - body markdown의 src를 `/img/{repoSlug}/{flat-imageName}`로 *치환*하여 normalize한 Post의 `body` 필드에 반영
  - 외부 http(s) 이미지는 변경 X
- 본문 markdown 안의 internal link 처리:
  - 모든 `[text](href)` 패턴에 대해 `rewriteInternalLink(href, { sourceCategory: repo.category })` 적용
  - body markdown의 href를 결과로 치환
- **clone 종료 후 `.git` 디렉토리 통째로 삭제** (`fs.rmSync(path.join(tmpDir, '.git'), { recursive: true, force: true })`) — 보안 (ADR-019)
- 가능하면 함수 종료 시 `tmpDir` 자체도 cleanup
- `frontmatter.draft === true` 필터

### 2. `/src/content.config.ts` 채움

```ts
import { defineCollection, z } from "astro:content";
import { loadLocalPosts, loadRemotePosts } from "./lib/content-loader";
import { site } from "./config/site";

const posts = defineCollection({
  loader: async () => {
    const localPosts = await loadLocalPosts("content", site.siteRepoUrl);
    const remotePosts = (
      await Promise.all(site.externalRepos.map(loadRemotePosts))
    ).flat();
    return [...localPosts, ...remotePosts].map(p => ({
      id: `${p.category}/${p.slug}`,
      ...p,
    }));
  },
  schema: z.object({ /* phase 2의 Zod schema 그대로 */ }),
});

export const collections = { posts };
```

기존 phase 2의 Zod schema 그대로 유지.

### 3. 빌드 검증용 디버그 (선택)

`src/pages/index.astro`에 임시 console.log 추가하여 빌드 로그에서 collection 길이 확인 가능. 단, 이 phase 종료 시 console.log는 제거하거나 phase 5에서 자연 교체된다.

## Acceptance Criteria

```bash
npm run build
test -d dist
```

빌드 통과 = 외부 fetch + 파싱 + image fetch + .git 삭제까지 모두 정상. 외부 글이 collection에 들어갔는지는 phase 6 빌드에서 자동 검증된다 (4개 글 → 4개 페이지 생성 여부).

## AC 검증 방법

위 명령 모두 exit 0이면 phase 4 status `"completed"`. 빌드 실패 3회 이상이면 `"error"` + `error_message` 기록.

## 주의사항

- **clone 종료 후 `.git` 디렉토리를 반드시 삭제하라** (ADR-019). 보안상 필수.
- **SVG 이미지 발견 시 빌드 실패시킴** (loud fail). graceful skip 금지.
- 외부 fetch 실패는 *빌드 실패*로 propagate (ADR-020 loud fail). try/catch로 swallow하지 마라.
- 임시 디렉토리는 빌드 종료 후 cleanup. `.git` 삭제 후 디렉토리 자체도 정리 권장.
- `_template.md`, `README.md`, `CLAUDE.md` 같은 파일은 skip. **harness-patterns 레포에서 처리 대상 파일**: `human-intervention-log.md`, `thin-hook-manifest.md` (lowercase 시작 + underscore 아님). `_template.md`, `README.md`, `CLAUDE.md`는 skip.
- 이미지 fetch는 raw.githubusercontent.com에서. 절대 GitHub web URL 사용 X.
- 단위 테스트 추가하지 마라 (testing.md 명시: 외부 fetch는 빌드로 검증).
- repo URL에서 owner/name 추출 시 trailing `.git` 또는 trailing `/` 제거 처리.
- 동시 fetch 중 race condition 주의 — 같은 image 이름 충돌 가능. 현재 harness-patterns 이미지 0개라 지금은 문제없으나 코드는 안전하게 (overwrite OK).
