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
      - q: useEffect와 useLayoutEffect는 브라우저 페인트 기준으로 언제 실행되나요?
        hint: DOM 커밋 직후 동기 실행(깜빡임 방지) vs 페인트 이후 비동기 실행(블로킹 방지)으로 구분해보세요.
        a: |
          `useLayoutEffect`는 DOM 변경 커밋 직후 **브라우저 페인트 이전에 동기 실행**되어 레이아웃 측정·위치 보정 시 깜빡임을 막습니다. `useEffect`는 **브라우저 페인트 이후 비동기 실행**되므로 대부분의 데이터 패칭·구독에 권장됩니다.
        doc: browser-rendering
      - q: 의존성 배열에서 값을 빼먹었을 때 발생하는 Stale Closure를 어떻게 해결하나요?
        hint: 의존성을 숨기지 않고 최신 상태를 참조하거나 React에 업데이트 계산을 위임하는 패턴을 떠올려보세요.
        a: |
          1) 의존성 배열에 실제 참조하는 값을 모두 포함하고, 2) 이전 상태 기반 갱신은 **함수형 업데이터(`setState(prev => ...)`)**나 `useReducer`로 바꾸며, 3) 최신 콜백 참조가 필요하지만 재구독은 피하고 싶을 때만 ref 패턴을 제한적으로 사용합니다.
        doc: closures-scope
---

## `useLayoutEffect` vs `useEffect`

| 구분 | 실행 시점 | 주요 용도 |
|---|---|---|
| `useLayoutEffect` | DOM 커밋 직후, **브라우저 페인트 이전** (동기) | DOM 크기 측정 후 깜빡임 없이 위치/스타일 보정 |
| `useEffect` | 브라우저 **페인트 이후** (비동기) | 데이터 패칭, 이벤트 구독, 외부 시스템 동기화 |

## Stale Closure 방지 패턴

- 최신 상태에 의존하는 업데이트는 **함수형 업데이터** (`setCount(c => c + 1)`) 사용
- 의존성 배열을 속이지 말고, 파생 값은 `useEffect`로 동기화하지 않고 **렌더 중 직접 계산**
