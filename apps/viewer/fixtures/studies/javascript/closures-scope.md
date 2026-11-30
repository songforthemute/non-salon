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
      - 클로저가 메모리 누수를 일으키는 대표적인 사례와 해결법은?
      - React에서 Stale Closure는 왜 발생하고 어떻게 해결하나요?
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
