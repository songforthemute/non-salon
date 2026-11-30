---
id: react-fiber
title: React Fiber & Reconciliation
keyword: React Fiber
category: react
related:
  - browser-rendering
  - event-loop
  - react-hooks
tags:
  - React
  - Fiber
  - Reconciliation
  - Concurrent
summary: Fiber 아키텍처의 Render/Commit 단계 분리, Diffing 휴리스틱(key), Concurrent Rendering의 작업 중단·재개 원리.
questions:
  - q: React의 Render 단계와 Commit 단계의 차이는 무엇인가요?
    a: |
      - **Render 단계(Reconciliation)**: 컴포넌트 함수를 호출해 새 Fiber 트리를 계산하고 변경점(Effect/Flags)을 수집합니다. **순수해야 하며 중단·재시작·폐기**될 수 있습니다.
      - **Commit 단계**: 계산된 변경 사항을 실제 DOM에 **동기적으로 한 번에 반영**하고, `useLayoutEffect` → 브라우저 페인트 → `useEffect` 순서로 실행합니다.
    followUps:
      - 리스트 렌더링에서 배열 index를 key로 쓰면 어떤 버그가 생기나요?
      - useTransition은 어떤 메커니즘으로 입력 지연을 줄이나요?
  - q: React가 Fiber 아키텍처를 도입한 핵심 이유는 무엇인가요?
    a: |
      기존 Stack Reconciler는 재귀 호출로 트리 전체를 동기적으로 끝까지 처리해 긴 렌더링 중 사용자 입력이나 애니메이션 프레임을 막았습니다.
      Fiber는 각 노드를 **연결 리스트(child / sibling / return) 구조의 작업 단위**로 쪼개 우선순위에 따라 작업을 중단하고 브라우저에 제어권을 양보할 수 있게 합니다.
    followUps:
      - Double Buffering(current 트리 vs workInProgress 트리)은 어떻게 동작하나요?
---

## Fiber 노드 구조

각 React 엘리먼트는 Fiber 노드로 대응되며, 재귀 콜 스택 대신 포인터로 연결됩니다.

- `child`: 첫 번째 자식 Fiber
- `sibling`: 다음 형제 Fiber
- `return`: 부모 Fiber
- `alternate`: `current` 트리와 `workInProgress` 트리를 서로 가리키는 포인터

## Diffing 2가지 핵심 가정

1. **서로 다른 타입의 두 엘리먼트**는 완전히 다른 트리를 만든다 → 기존 서브트리를 언마운트하고 새로 생성.
2. **`key` prop**으로 리스트 아이템의 동일성을 힌트로 제공한다 → 중간 삽입·삭제·정렬 시 기존 state와 DOM을 올바르게 재사용.
