---
id: browser-rendering
title: Browser Rendering Pipeline (CRP)
keyword: Browser Rendering
category: browser
related:
  - event-loop
  - react-fiber
  - http-cache-cors
tags:
  - CRP
  - Reflow
  - Composite
  - Performance
summary: HTML/CSS 파싱부터 DOM·CSSOM, Render Tree, Layout, Paint, Composite까지의 핵심 렌더링 파이프라인과 성능 최적화 원칙.
questions:
  - q: Reflow(Layout)와 Repaint, Composite의 차이를 설명하고, 애니메이션에 transform/opacity를 권장하는 이유를 말해주세요.
    a: |
      - **Layout(Reflow)**: 요소의 크기·위치 등 기하학적 정보를 다시 계산하는 단계(`width`, `top`, `margin` 변경 등).
      - **Paint(Repaint)**: 픽셀의 색상·그림자·배경 등을 비트맵으로 그리는 단계(`color`, `background-color` 변경 등).
      - **Composite**: 이미 페인트된 레이어들을 GPU 컴포지터 스레드에서 합성하는 단계.

      `transform`과 `opacity`는 별도 컴포지터 레이어로 승격될 경우 **Layout과 Paint를 건너뛰고 Composite 단계만** 실행하므로, 메인 스레드가 바빠도 60fps에 가까운 부드러운 애니메이션을 유지할 수 있습니다.
    followUps:
      - will-change를 모든 요소에 남용하면 어떤 문제가 생기나요?
      - Layout Thrashing(강제 동기 레이아웃)은 어떤 코드에서 발생하나요?
  - q: 브라우저가 HTML을 파싱할 때 `<script>`, `defer`, `async`는 각각 어떻게 동작하나요?
    a: |
      - **일반 `<script>`**: HTML 파싱을 즉시 중단하고 스크립트를 다운로드·실행한 뒤 파싱을 재개합니다.
      - **`async`**: HTML 파싱과 병렬로 다운로드하고, 다운로드가 끝나자마자 파싱을 중단해 실행합니다(실행 순서 보장 안 됨).
      - **`defer`**: HTML 파싱과 병렬로 다운로드한 뒤, 문서 파싱이 끝난 직후(`DOMContentLoaded` 직전) 선언 순서대로 실행합니다.
    followUps:
      - '`<script type="module">`은 기본적으로 `async`와 `defer` 중 어느 쪽과 같나요?'
---

## Critical Rendering Path (CRP)

브라우저가 네트워크로 받은 바이트 스트림을 화면의 픽셀로 바꾸는 과정은 크게 5단계로 나뉩니다.

1. **DOM 생성**: HTML 바이트 → 문자 → 토큰 → 노드 → DOM 트리
2. **CSSOM 생성**: CSS 파싱 후 스타일 규칙을 계층화 (렌더 차단 리소스)
3. **Render Tree 구성**: DOM + CSSOM 결합 (`display: none` 제외, `visibility: hidden` 포함)
4. **Layout (Reflow)**: 각 노드의 뷰포트 내 정확한 좌표와 크기 계산
5. **Paint & Composite**: 레이어별 픽셀 래스터화 후 GPU에서 최종 프레임 합성

## Layout Thrashing 주의

DOM 스타일을 변경(Write)한 직후 기하 속성(`offsetHeight`, `getBoundingClientRect()`)을 읽으면(Read) 브라우저가 최신 값을 반환하기 위해 **강제 동기 레이아웃(Forced Synchronous Layout)**을 즉시 수행합니다.

```ts
// Bad: 루프 안에서 Write -> Read 반복
for (const el of items) {
  el.style.width = "100px";
  const h = el.offsetHeight; // 매 반복마다 Reflow 강제
}

// Good: Read 일괄 수행 후 Write 일괄 수행
const heights = items.map((el) => el.offsetHeight);
items.forEach((el, i) => {
  el.style.width = `${heights[i]}px`;
});
```
