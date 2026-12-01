---
id: web-security
title: XSS, CSRF & Browser Security
keyword: XSS · CSRF · CSP
category: network
parent: http-cache-cors
related:
  - browser-rendering
tags:
  - Security
  - XSS
  - CSRF
  - Cookie
summary: 프론트엔드 보안 핵심 공격 벡터(XSS, CSRF)의 동작 원리와 HttpOnly, SameSite, CSP 기반 방어 전략.
questions:
  - q: JWT를 localStorage에 저장하는 것과 HttpOnly Cookie에 저장하는 것의 보안 트레이드오프를 설명해주세요.
    a: |
      - **`localStorage`**: JavaScript에서 직접 읽을 수 있어 **XSS**에 취약하지만, 요청에 자동 첨부되지 않아 CSRF 영향은 적습니다.
      - **`HttpOnly + Secure + SameSite Cookie`**: JS 접근이 불가능해 **XSS로 토큰을 탈취하기 어렵고**, `SameSite=Lax/Strict`와 CSRF 토큰을 병행하면 CSRF도 효과적으로 방어할 수 있어 일반적으로 더 안전합니다.
    followUps:
      - q: CSP(Content-Security-Policy) 헤더가 XSS 피해를 어떻게 줄여주나요?
        hint: 공격자가 스크립트 태그를 주입하더라도 브라우저가 실행을 허용하는 출처·인라인 정책 관점에서 답해보세요.
        a: |
          `script-src` 등으로 허용된 출처·nonce/hash 외의 스크립트 실행과 **인라인 스크립트·`eval()`을 브라우저 차원에서 차단**해, 마크업 주입 취약점이 있더라도 실제 악성 스크립트 실행과 외부 데이터 유출(`connect-src`)을 크게 제한합니다.
---

## 핵심 방어 체크리스트

- **XSS 방어**: 출력 인코딩/이스케이프, `dangerouslySetInnerHTML` 최소화 및 신뢰할 수 있는 sanitizer 사용, **CSP(Content-Security-Policy)** 적용
- **CSRF 방어**: 쿠키 `SameSite=Lax` (또는 `Strict`), 상태 변경 요청에 CSRF 토큰 검증, `Origin`/`Referer` 헤더 검증
- **외부 링크**: `target="_blank"` 시 `rel="noopener noreferrer"` 적용
