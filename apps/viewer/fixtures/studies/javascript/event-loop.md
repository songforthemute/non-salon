---
id: event-loop
title: JavaScript Event Loop & Task Queues
keyword: Event Loop
category: javascript
related:
  - browser-rendering
  - closures-scope
  - react-fiber
tags:
  - JavaScript
  - Async
  - Microtask
  - Runtime
summary: 싱글 스레드 JavaScript 런타임에서 비동기 작업이 콜 스택, 마이크로태스크 큐, 태스크 큐, rAF를 거쳐 실행되는 순서.
questions:
  - q: Promise.then과 setTimeout(fn, 0) 중 무엇이 먼저 실행되며, 그 이유는 무엇인가요?
    a: |
      항상 **`Promise.then`이 먼저 실행**됩니다.
      `Promise.then` 콜백은 **Microtask Queue**에 들어가고, `setTimeout` 콜백은 **Macrotask(Task) Queue**에 들어갑니다.
      현재 콜 스택이 비면 이벤트 루프는 다음 Task를 꺼내기 전에 Microtask Queue가 **완전히 빌 때까지** 모든 마이크로태스크를 우선 처리합니다.
    followUps:
      - q: 마이크로태스크가 계속 새로운 마이크로태스크를 예약하면 렌더링은 어떻게 되나요?
        hint: 이벤트 루프가 렌더링 단계로 넘어가기 위한 Microtask Queue 종료 조건을 떠올려보세요.
        a: |
          이벤트 루프는 **Microtask Queue가 완전히 빌 때까지** 다음 단계로 넘어가지 않으므로 렌더링과 사용자 입력 처리가 기아 상태(Starvation)에 빠져 **화면이 완전히 멈춥니다**. 긴 작업은 `setTimeout`이나 `scheduler.yield()`로 태스크를 쪼개야 합니다.
      - q: requestAnimationFrame 콜백은 태스크 큐와 마이크로태스크 큐 중 언제 실행되나요?
        hint: 브라우저가 16.6ms 주기로 화면을 다시 그리는 Update the Rendering 단계와의 관계를 생각해보세요.
        a: |
          일반 태스크 큐가 아니라 **브라우저 렌더링 직전(Style → Layout → Paint 이전)**의 별도 애니메이션 프레임 콜백 단계에서 실행됩니다. 덕분에 디스플레이 주사율에 맞춘 부드러운 프레임 업데이트가 가능합니다.
        doc: browser-rendering
  - q: async/await 함수 내부에서 await 이후의 코드는 어떻게 스케줄링되나요?
    a: |
      `await expr`는 `Promise.resolve(expr).then(...)`의 문법적 설탕(syntactic sugar)입니다.
      `await` 앞까지는 동기적으로 실행되고, `await` 이후의 나머지 본문은 프로미스가 이행된 뒤 **Microtask Queue**에 등록되어 현재 동기 실행이 끝난 후 이어서 실행됩니다.
    followUps:
      - q: await 뒤에 일반 원시값(`await 1`)을 두어도 마이크로태스크로 밀리나요?
        hint: "`await expr`가 내부적으로 `Promise.resolve(expr)`로 감싸진다는 명세를 떠올려보세요."
        a: |
          네, **항상 Microtask Queue로 밀립니다**. `await 1`도 `Promise.resolve(1)`로 래핑된 뒤 이어지는 코드를 `.then()` 콜백으로 예약하므로, 현재 동기 호출 스택이 모두 끝난 뒤에 재개됩니다.
---

## 실행 순서 요약

한 번의 이벤트 루프 틱(Tick)은 다음 흐름을 따릅니다.

1. **Task Queue(Macrotask)**에서 태스크 1개를 꺼내 콜 스택에서 실행 (`setTimeout`, DOM 이벤트, I/O)
2. 콜 스택이 비면 **Microtask Queue**를 **전부** 비울 때까지 실행 (`Promise.then`, `queueMicrotask`, `MutationObserver`)
3. 렌더링 타이밍(보통 16.6ms 주기)이라면 **`requestAnimationFrame` → Style/Layout/Paint/Composite** 수행

```js
console.log("1: sync");
setTimeout(() => console.log("4: macrotask"), 0);
Promise.resolve().then(() => console.log("3: microtask"));
console.log("2: sync");
// 출력 순서: 1 -> 2 -> 3 -> 4
```

## 렌더링 지연(Starvation) 주의

Microtask Queue는 비워질 때까지 다음 단계(렌더링 및 다음 Task)로 넘어가지 않기 때문에, 재귀적으로 마이크로태스크를 무한 예약하면 **브라우저 UI가 완전히 멈춥니다.** 긴 연산은 `scheduler.yield()` 또는 `MessageChannel` / `setTimeout`으로 태스크를 쪼개 메인 스레드에 제어권을 돌려줘야 합니다.
