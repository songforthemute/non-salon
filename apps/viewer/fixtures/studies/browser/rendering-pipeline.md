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
      - q: will-change를 모든 요소에 남용하면 어떤 문제가 생기나요?
        hint: 컴포지터 레이어 승격 시 GPU 메모리(VRAM)와 레이어 합성 비용 관점에서 생각해보세요.
        a: |
          각 요소가 별도 GPU 텍스처 레이어로 승격되면서 **VRAM 사용량이 급증**하고 레이어 트리 관리·합성 비용이 커져 오히려 프레임 드랍과 모바일 OOM을 유발할 수 있습니다. 애니메이션 직전에만 적용하고 종료 시 해제하는 것이 원칙입니다.
      - q: Layout Thrashing(강제 동기 레이아웃)은 어떤 코드에서 발생하나요?
        hint: DOM 스타일 쓰기(Write) 직후 기하 정보 읽기(Read)를 반복하는 패턴을 떠올려보세요.
        a: |
          반복문 안에서 스타일을 변경한 직후 `offsetHeight`, `getBoundingClientRect()` 같은 레이아웃 속성을 읽으면 브라우저가 최신 값을 반환하기 위해 **매 반복마다 Reflow를 강제 실행**합니다. 읽기(Read)와 쓰기(Write)를 일괄 분리하거나 `requestAnimationFrame`으로 묶어 방지합니다.
  - q: 브라우저가 HTML을 파싱할 때 `<script>`, `defer`, `async`는 각각 어떻게 동작하나요?
    a: |
      - **일반 `<script>`**: HTML 파싱을 즉시 중단하고 스크립트를 다운로드·실행한 뒤 파싱을 재개합니다.
      - **`async`**: HTML 파싱과 병렬로 다운로드하고, 다운로드가 끝나자마자 파싱을 중단해 실행합니다(실행 순서 보장 안 됨).
      - **`defer`**: HTML 파싱과 병렬로 다운로드한 뒤, 문서 파싱이 끝난 직후(`DOMContentLoaded` 직전) 선언 순서대로 실행합니다.
    followUps:
      - q: '`<script type="module">`은 기본적으로 `async`와 `defer` 중 어느 쪽과 같나요?'
        hint: ES 모듈은 의존성 그래프(`import`)를 먼저 해석해야 하므로 실행 순서와 파싱 차단 여부를 떠올려보세요.
        a: |
          기본적으로 **`defer`처럼 동작**합니다. HTML 파싱을 막지 않고 병렬로 모듈 그래프를 다운로드한 뒤, 문서 파싱 완료 직후 선언 순서대로 실행됩니다. (`async` 속성을 명시하면 다운로드 완료 즉시 실행되도록 바꿀 수 있습니다.)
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
