# `songforthemute/studies` 콘텐츠 스키마 가이드

`@non-salon/viewer` (`apps/viewer`)는 별도의 GitHub Private 저장소(`songforthemute/studies`) 또는 로컬 디렉터리의 Markdown 문서를 빌드 타임에 읽어 마인드맵 그래프·위키 문서·면접 Q&A 덱·이력서 번들(`apps/viewer/src/generated/content.json`)로 컴파일한다.

## 1. 권장 디렉터리 구조

```text
studies/
├── map.yaml                     # 루트 제목 및 카테고리 메타데이터(라벨, 색상, 순서)
├── glossary.yaml                # 단일 용어 사전 (선택, 본문/Q&A 자동 툴팁·Glossary 탭·검색 연동)
├── browser/
│   └── rendering-pipeline.md
├── javascript/
│   ├── event-loop.md
│   ├── closures-scope.md
│   └── typescript-type-system.md
├── react/
│   ├── react-fiber.md
│   └── react-hooks.md
├── network/
│   ├── http-cache-cors.md
│   └── web-security.md
└── resume/
    └── profile.md
```

- `README.md`와 점(`.`)으로 시작하는 파일/폴더는 자동으로 무시된다.
- 하위 폴더 이름은 frontmatter에 `category`가 없을 때 기본 카테고리로 사용된다.
- 샘플 구조는 이 저장소의 `apps/viewer/fixtures/studies/`를 그대로 복사해 시작할 수 있다.

## 2. `map.yaml` 포맷

```yaml
title: non.salon / studies
subtitle: Frontend Interview & CS Map
categories:
  browser:
    label: Browser & Rendering
    color: sky
    order: 1
  javascript:
    label: JavaScript & TS
    color: amber
    order: 2
  react:
    label: React & State
    color: violet
    order: 3
  network:
    label: Network & Security
    color: emerald
    order: 4
  resume:
    label: Resume & Projects
    color: rose
    order: 5
```

- 허용 `color`: `sky`, `amber`, `violet`, `emerald`, `rose`, `slate` (기본값 `slate`).
- `map.yaml`이 없어도 문서는 컴파일되며, 문서의 `category` 값으로 자동 생성된다.

## 3. Markdown Frontmatter 스키마

```markdown
---
id: react-hooks
title: React Hooks와 클로저 동작 원리
keyword: React Hooks
category: react
parent: react-fiber
related:
  - closures-scope
  - event-loop
tags:
  - react
  - hooks
  - closure
type: doc
summary: Fiber 노드의 memoizedState 링크드 리스트와 클로저 캡처로 이해하는 Hook 규칙과 stale closure 대응.
questions:
  - q: React Hook을 조건문이나 반복문 안에서 호출하면 안 되는 이유는 무엇인가요?
    a: |
      React는 컴포넌트별 Fiber 노드의 `memoizedState`에 Hook 상태를 **호출 순서 기반 단일 연결 리스트**로 저장합니다.
      조건문 때문에 렌더마다 호출 순서가 달라지면 이전 렌더의 Hook 슬롯과 현재 Hook이 어긋나 잘못된 상태를 읽게 됩니다.
    followUps:
      - q: useEffect와 useLayoutEffect의 실행 시점 차이는?
        hint: DOM 커밋 직후 동기 실행 vs 브라우저 페인트 이후 비동기 실행으로 나눠보세요.
        a: |
          `useLayoutEffect`는 DOM 커밋 직후 **페인트 이전**에 동기 실행되어 레이아웃 보정 시 깜빡임을 막고, `useEffect`는 **페인트 이후** 비동기 실행됩니다.
        doc: browser-rendering
      - stale closure 문제가 발생했을 때 해결하는 패턴은?  # 단순 문자열도 호환됨
---

## 1. 핵심 개념

본문 Markdown (GFM 지원). `##` 및 `###` 제목은 자동으로 우측/상단 목차(TOC)에 등록된다.
```

| 필드 | 필수 | 타입 | 설명 |
|---|---|---|---|
| `id` | 권장 | `string` | 문서 및 마인드맵 노드 고유 ID. 미지정 시 파일명을 slugify하여 사용 |
| `title` | 권장 | `string` | 문서 전체 제목 |
| `keyword` | 선택 | `string` | 마인드맵 캔버스 노드에 표시할 짧은 키워드 (미지정 시 `title`) |
| `category` | 선택 | `string` | `map.yaml`의 카테고리 키 (미지정 시 상위 디렉터리명) |
| `parent` | 선택 | `string` | 트리 계층의 부모 문서 `id`. 지정 시 해당 문서의 하위 노드로 연결 (순환 참조 자동 방지) |
| `related` | 선택 | `string[]` | 카테고리를 넘나드는 연관 키워드 `id` 목록. 캔버스에 점선 크로스 링크로 표시 |
| `tags` | 선택 | `string[]` | 검색 및 문서 메타 태그 |
| `type` | 선택 | `"doc" \| "qa" \| "resume"` | 기본값 `"doc"`. `"resume"`으로 지정하면 상단 `Resume` 탭에 바로 노출 |
| `summary` | 선택 | `string` | 노드/인덱스 카드에 표시할 한 줄 요약 |
| `questions` | 선택 | `{ q, a, followUps? }[]` | 면접 예상 질문(답변 숨기기/보이기 셀프 테스트 및 `Q&A` 덱에 자동 집계) |

## 4. `glossary.yaml` 포맷 (단일 용어 사전)

`studies/glossary.yaml`에 핵심 용어를 단일 리스트로 모아두면 다음 세 곳에 자동 반영된다.

1. 상단 **`Glossary` 탭** (카테고리·텍스트 필터, `A–Z`/`ㄱ–ㅎ` 빠른 이동, 정의 숨기기 셀프 테스트, 랜덤 셔플)
2. **`⌘K` 통합 검색** (`glossary` 결과로 바로 이동)
3. **본문 및 Q&A 답변 내 인라인 툴팁** (코드 블록·링크·제목 제외, 문서/답변당 첫 등장 위치에만 점선 밑줄 표시)

```yaml
terms:
  - id: tdz
    term: TDZ
    fullName: Temporal Dead Zone
    aliases:
      - 일시적 사각지대
    category: javascript
    definition: "`let`·`const` 선언이 스코프 진입 후 실제 초기화 문에 도달하기 전까지 참조할 수 없는 구간."
    relatedDocs:
      - closures-scope
```

| 필드 | 필수 | 타입 | 설명 |
|---|---|---|---|
| `id` | 선택 | `string` | 고유 ID (미지정 시 `term`을 slugify) |
| `term` | 필수 | `string` | 대표 용어/약어 (본문 자동 매칭 대상) |
| `fullName` | 선택 | `string` | 영문 원어 또는 풀네임 |
| `aliases` | 선택 | `string[]` | 한글명·동의어 목록 (검색 및 본문 자동 매칭 대상) |
| `category` | 선택 | `string` | `map.yaml`의 카테고리 키 (미지정 시 `general`) |
| `definition` | 필수 | `string` | 1~3문장 핵심 정의 (Markdown 인라인 서식 지원) |
| `relatedDocs` | 선택 | `string[]` | 연결할 문서 `id` 목록 (카드 및 툴팁에서 바로 이동) |

`glossary.yaml`은 최상위 `terms:` 키 또는 바로 YAML 배열(`- term: ...`) 형태 모두 지원하며, 파일이 없어도 빌드는 정상 동작한다.

## 5. `apps/viewer`와 연동하기

`apps/viewer/scripts/build-content.ts`는 다음 우선순위로 콘텐츠 소스를 결정한다.

1. `--fixtures` 플래그 전달 시: `apps/viewer/fixtures/studies/` (CI 결정적 빌드)
2. `STUDIES_LOCAL_DIR` 환경 변수 설정 시: 지정한 로컬 클론 디렉터리 (예: `../../../studies`)
3. `STUDIES_REPO` + `STUDIES_GITHUB_TOKEN`(또는 `GH_TOKEN`) 설정 시: GitHub Tarball API로 Private 저장소 가져오기
4. 위 설정이 모두 없을 때: 내장 샘플 `apps/viewer/fixtures/studies/`로 폴백

### 로컬 개발 시 권장 방식

```bash
# 1. 별도 폴더에 studies 저장소 클론
git clone https://github.com/songforthemute/studies.git ../studies

# 2. 초기 샘플을 복사해 시작하고 싶다면
cp -R apps/viewer/fixtures/studies/. ../studies/

# 3. apps/viewer/.env 생성
cp apps/viewer/.env.example apps/viewer/.env
# STUDIES_LOCAL_DIR=../../../studies 설정 (apps/viewer 기준 상대 경로 또는 절대 경로)

# 4. 개발 서버 실행
pnpm --filter @non-salon/viewer dev
```

### Cloudflare Workers (Static Assets) 배포 시 (`studies.non.salon`)

- **Worker 이름:** `non-salon-studies` (`apps/viewer/wrangler.jsonc`)
- **Production branch:** `main`
- **Root directory:** `apps/viewer`
- **Build command:** `pnpm run build`
- **Deploy command:** `npx wrangler deploy`
- **Build watch paths:** `apps/viewer/*`, `pnpm-lock.yaml`, `package.json`, `pnpm-workspace.yaml`
- **Build variables & secrets:**
  - `NODE_VERSION=24`
  - `STUDIES_REPO=songforthemute/studies`
  - `STUDIES_BRANCH=main`
  - `STUDIES_GITHUB_TOKEN=<Contents: Read-only 권한의 Fine-grained PAT>`
- **SEO 차단:** `apps/viewer/index.html`의 `<meta name="robots" content="noindex, nofollow, noarchive" />`와 `apps/viewer/public/_headers`의 `X-Robots-Tag`로 검색엔진 색인을 차단한다.
- **비공개 운영을 원할 때:** Worker의 **Access** 탭(Cloudflare Zero Trust Access)을 켜면 별도 인증 백엔드 없이 본인만 접근하도록 보호할 수 있다.
