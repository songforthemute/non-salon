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
      - q: 리스트 렌더링에서 배열 index를 key로 쓰면 어떤 버그가 생기나요?
        hint: React Diffing이 `key`를 기준으로 기존 컴포넌트 인스턴스(state)와 DOM을 재사용한다는 원리를 떠올려보세요.
        a: |
          항목이 중간에 삽입·삭제·정렬되면 각 요소의 `index`가 한 칸씩 밀리면서, React가 **다른 데이터의 항목에 이전 위치의 비제어 입력값·로컬 state를 잘못 매칭**해 UI와 데이터가 어긋납니다.
      - q: useTransition은 어떤 메커니즘으로 입력 지연을 줄이나요?
        hint: Fiber의 우선순위(Lane) 구분과 Render 단계 중단·양보(Time Slicing) 원리를 연결해보세요.
        a: |
          `startTransition`으로 감싼 상태 업데이트에 **낮은 우선순위(Transition Lane)**를 부여해, 렌더링 도중 키보드 입력 같은 긴급 업데이트가 들어오면 진행 중이던 Render 작업을 중단하고 입력을 먼저 커밋한 뒤 재개합니다.
  - q: React가 Fiber 아키텍처를 도입한 핵심 이유는 무엇인가요?
    a: |
      기존 Stack Reconciler는 재귀 호출로 트리 전체를 동기적으로 끝까지 처리해 긴 렌더링 중 사용자 입력이나 애니메이션 프레임을 막았습니다.
      Fiber는 각 노드를 **연결 리스트(child / sibling / return) 구조의 작업 단위**로 쪼개 우선순위에 따라 작업을 중단하고 브라우저에 제어권을 양보할 수 있게 합니다.
    followUps:
      - q: Double Buffering(current 트리 vs workInProgress 트리)은 어떻게 동작하나요?
        hint: 화면에 이미 표시된 트리와 백그라운드에서 계산 중인 트리를 `alternate` 포인터로 교체하는 구조를 떠올려보세요.
        a: |
          화면에 표시 중인 `current` 트리를 직접 수정하지 않고, `alternate`로 연결된 `workInProgress` 트리에서 Render 작업을 완료한 뒤 **Commit 시점에 루트 포인터만 한 번에 스왑**합니다. 덕분에 불완전한 중간 UI가 노출되지 않고 중단·폐기도 안전합니다.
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
