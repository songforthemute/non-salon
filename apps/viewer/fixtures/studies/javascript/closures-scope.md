---
id: closures-scope
title: Closure, Lexical Scope & Memory
keyword: Closure & Scope
category: javascript
related:
  - event-loop
  - react-hooks
  - typescript-type-system
tags:
  - JavaScript
  - Scope
  - Closure
  - GC
summary: 렉시컬 환경(Lexical Environment)이 함수 선언 시점에 바인딩되는 원리와 클로저 활용, Stale Closure 및 메모리 누수 주의점.
questions:
  - q: 클로저(Closure)란 무엇이며, 프론트엔드 실무에서 어디에 자주 쓰이나요?
    a: |
      클로저는 **함수와 그 함수가 선언된 렉시컬 환경(외부 스코프 변수 참조)의 조합**입니다. 외부 함수 실행이 끝난 뒤에도 내부 함수가 외부 변수를 계속 참조하고 있다면 해당 변수는 GC되지 않고 살아남습니다.

      실무에서는 **데이터 은닉(모듈 패턴)**, **디바운스/쓰로틀 유틸**, **커링/이벤트 핸들러 팩토리**, 그리고 **React Hooks의 상태 유지**에 핵심적으로 쓰입니다.
    followUps:
      - q: 클로저가 메모리 누수를 일으키는 대표적인 사례와 해결법은?
        hint: GC의 도달 가능성(Reachability)과 해제되지 않은 전역 리스너·타이머의 관계를 생각해보세요.
        a: |
          큰 DOM 노드나 배열을 캡처한 이벤트 리스너·`setInterval` 콜백을 해제하지 않으면 전역 루트에서 도달 가능한 참조가 남아 GC되지 않습니다. `removeEventListener`·`clearInterval`로 정리하거나 참조를 `null`로 끊어 해결합니다.
      - q: React에서 Stale Closure는 왜 발생하고 어떻게 해결하나요?
        hint: 렌더마다 함수 컴포넌트 스코프가 새로 생성되고, `useEffect`/콜백이 생성 시점의 값을 캡처한다는 점을 떠올려보세요.
        a: |
          의존성 배열에 빠진 `state`/`props`를 이전 렌더 시점의 클로저가 계속 붙잡고 있어 최신 값을 보지 못하기 때문입니다. **의존성 배열을 정직하게 채우거나**, 이전 상태 기반 업데이트에는 **함수형 업데이터(`setCount(c => c + 1)`)**를 사용합니다.
        doc: react-hooks
---

## 렉시컬 스코프 (Static Scope)

JavaScript는 함수를 **어디서 호출했는지**가 아니라 **어디서 정의했는지**에 따라 상위 스코프가 결정됩니다.

```ts
function createCounter(initial = 0) {
  let count = initial;
  return {
    inc: () => ++count,
    get: () => count,
  };
}
```

- `createCounter` 호출이 끝나 콜 스택에서 제거되어도, 반환된 `inc`/`get` 함수의 `[[Environment]]`가 `count`를 참조하므로 상태가 안전하게 캡슐화됩니다.
- 단, 큰 DOM 노드나 대용량 배열을 참조하는 이벤트 리스너 클로저를 해제(`removeEventListener`)하지 않으면 GC 대상에서 빠져 메모리 누수로 이어질 수 있습니다.
