---
id: typescript-type-system
title: TypeScript Type System & Generics
keyword: TypeScript Types
category: javascript
related:
  - closures-scope
  - react-hooks
tags:
  - TypeScript
  - Generics
  - Variance
summary: 구조적 타이핑, 제네릭 제약과 추론, 판별 유니온(Discriminated Union) 및 공변/반공변 핵심 정리.
questions:
  - q: TypeScript의 구조적 타이핑(Structural Typing)이란 무엇이며, 명목적 타이핑과의 차이는 무엇인가요?
    a: |
      구조적 타이핑은 타입의 **이름**이 아니라 **내부 프로퍼티의 형태(구조)**가 호환되면 같은 타입으로 인정하는 방식입니다.
      덕 타이핑과 달리 **컴파일 타임**에 정적으로 검사되며, 도메인 ID처럼 이름이 같으면 안 되는 경우에는 **Branded Type** (`string & { readonly __brand: "UserId" }`) 패턴으로 명목적 제약을 흉내 냅니다.
    followUps:
      - q: 함수 매개변수 타입이 반공변(Contravariant)인 이유를 설명해 주세요.
        hint: "`(d: Dog) => void`를 기대하는 자리에 `(a: Animal) => void`를 넘겼을 때 런타임에 안전한지 반대로 따져보세요."
        a: |
          호출자가 `Dog`를 넘길 것으로 기대하는 자리에 모든 `Animal`을 처리할 수 있는 함수(`(a: Animal) => void`)를 넣으면 안전하지만, 반대로 `Animal` 자리에 `Dog` 전용 함수를 넣으면 `Cat`이 들어왔을 때 런타임 오류가 납니다. 따라서 매개변수는 서브타입 관계가 역전되는 **반공변**이어야 타입 안전합니다.
      - q: unknown과 any의 차이는 무엇인가요?
        hint: "타입 체크를 '끄는 것'과 '사용 전 좁히기(Narrowing)를 강제하는 것'의 차이로 설명해보세요."
        a: |
          `any`는 타입 검사를 완전히 우회해 어떤 연산이나 할당도 허용하지만, `unknown`은 **모든 값을 받을 수 있되 타입 가드(`typeof`, `in`, 스키마 검증 등)로 좁히기 전에는 프로퍼티 접근·호출을 금지**하는 타입 안전한 최상위 타입입니다.
---

## 판별 유니온 (Discriminated Union)

상태 모델링 시 불리언 플래그(`isLoading`, `isError`)를 여러 개 두면 불가능한 상태 조합이 생깁니다. 리터럴 태그 필드로 유니온을 구성하면 컴파일러가 분기 누락(`never` 체크)까지 잡아줍니다.

```ts
type AsyncState<T> =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "success"; data: T }
  | { status: "error"; message: string };
```

## 공변(Covariance) vs 반공변(Contravariance)

- **반환 타입 / 읽기 전용 프로퍼티**: 공변 (`Dog`는 `Animal` 자리에 대입 가능)
- **함수 매개변수 (`strictFunctionTypes: true`)**: 반공변 (`(a: Animal) => void`는 `(d: Dog) => void` 자리에 대입 가능)
