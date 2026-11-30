# `songforthemute/studies` 콘텐츠 스키마 가이드

`@non-salon/viewer` (`apps/viewer`)는 별도의 GitHub Private 저장소(`songforthemute/studies`) 또는 로컬 디렉터리의 Markdown 문서를 빌드 타임에 읽어 마인드맵 그래프·위키 문서·면접 Q&A 덱·이력서 번들(`apps/viewer/src/generated/content.json`)로 컴파일한다.

## 1. 권장 디렉터리 구조

```text
studies/
├── map.yaml                     # 루트 제목 및 카테고리 메타데이터(라벨, 색상, 순서)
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
      - useEffect와 useLayoutEffect의 실행 시점 차이는?
      - stale closure 문제가 발생했을 때 해결하는 패턴은?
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

## 4. `apps/viewer`와 연동하기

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

### Cloudflare Pages 배포 시 (`study.non.salon`, 추후)

- **Root directory:** `apps/viewer`
- **Build command:** `pnpm build`
- **Build output directory:** `dist`
- **Environment variables:**
  - `STUDIES_REPO=songforthemute/studies`
  - `STUDIES_BRANCH=main`
  - `STUDIES_GITHUB_TOKEN=<Contents: Read-only 권한의 Fine-grained PAT>`
- **비공개 운영을 원할 때:** Cloudflare Zero Trust Access 정책을 `study.non.salon`에 적용하면 별도 인증 백엔드 없이 본인만 접근하도록 보호할 수 있다.
- **콘텐츠 푸시 시 자동 재빌드:** Cloudflare Pages Deploy Hook URL을 발급해 `songforthemute/studies`의 GitHub Action에서 `main` 푸시 시 호출하면 새 글이 바로 반영된다.
