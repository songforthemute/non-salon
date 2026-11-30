---
id: react-hooks
title: React Hooks, Stale Closure & Effects
keyword: Hooks & Effects
category: react
parent: react-fiber
related:
  - closures-scope
  - typescript-type-system
tags:
  - React
  - Hooks
  - useEffect
summary: Fiber의 Hook 연결 리스트 저장 방식, 호출 순서 규칙의 이유, useEffect와 useLayoutEffect 차이 및 Stale Closure 대응.
questions:
  - q: Hook을 조건문이나 반복문 안에서 호출하면 안 되는 이유는 무엇인가요?
    a: |
      React는 각 컴포넌트의 Hook 상태를 **Fiber 노드의 `memoizedState` 연결 리스트**에 호출 순서대로 저장합니다.
      조건문 때문에 렌더마다 Hook 호출 순서나 개수가 달라지면, 이전 렌더의 상태 노드가 엉뚱한 Hook에 매칭되어 상태가 꼬이게 됩니다.
    followUps:
      - useEffect와 useLayoutEffect는 브라우저 페인트 기준으로 언제 실행되나요?
      - 의존성 배열에서 값을 빼먹었을 때 발생하는 Stale Closure를 어떻게 해결하나요?
---

## `useLayoutEffect` vs `useEffect`

| 구분 | 실행 시점 | 주요 용도 |
|---|---|---|
| `useLayoutEffect` | DOM 커밋 직후, **브라우저 페인트 이전** (동기) | DOM 크기 측정 후 깜빡임 없이 위치/스타일 보정 |
| `useEffect` | 브라우저 **페인트 이후** (비동기) | 데이터 패칭, 이벤트 구독, 외부 시스템 동기화 |

## Stale Closure 방지 패턴

- 최신 상태에 의존하는 업데이트는 **함수형 업데이터** (`setCount(c => c + 1)`) 사용
- 의존성 배열을 속이지 말고, 파생 값은 `useEffect`로 동기화하지 않고 **렌더 중 직접 계산**
