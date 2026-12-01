---
id: http-cache-cors
title: HTTP/2·3, Caching & CORS
keyword: HTTP · Cache · CORS
category: network
related:
  - browser-rendering
  - web-security
tags:
  - HTTP
  - Cache-Control
  - CORS
  - Network
summary: HTTP 버전별 전송 계층 차이, 브라우저 캐시(Cache-Control/ETag) 전략, 그리고 CORS Preflight 동작 원리.
questions:
  - q: CORS 에러는 서버와 브라우저 중 누가 차단하는 것이며, Preflight(OPTIONS) 요청은 언제 발생하나요?
    a: |
      **브라우저가 Same-Origin Policy(SOP)에 따라 응답 접근을 차단**합니다(요청 자체는 서버에 도달할 수 있음).
      `GET`/`POST` 단순 요청(Simple Request) 조건을 벗어나는 경우 — 예를 들어 `Authorization` 같은 커스텀 헤더, `Content-Type: application/json`, `PUT`/`DELETE` 메서드 — 브라우저는 본 요청 전에 `OPTIONS` **Preflight** 요청을 보내 서버의 허용 여부(`Access-Control-Allow-*`)를 먼저 확인합니다.
    followUps:
      - q: Credentials(쿠키)를 포함한 CORS 요청에서 Access-Control-Allow-Origin에 `*`를 쓸 수 없는 이유는?
        hint: 브라우저가 인증된 쿠키를 자동으로 싣는 상황에서 임의의 악성 출처가 응답을 읽게 될 위험을 생각해보세요.
        a: |
          `Access-Control-Allow-Credentials: true`와 와일드카드(`*`)를 함께 허용하면 인터넷의 **모든 악성 출처가 피해자의 인증 쿠키로 API 응답을 읽어갈 수 있기 때문**입니다. 브라우저는 보안상 반드시 요청 출처와 일치하는 명시적 Origin만 허용합니다.
        doc: web-security
      - q: Cache-Control의 max-age=0과 no-store의 차이는 무엇인가요?
        hint: "'캐시에 저장하되 매번 재검증(304)' vs '아예 저장 자체를 금지'의 차이입니다."
        a: |
          `max-age=0`(및 `no-cache`)은 리소스를 캐시에 저장하되 사용 전 서버에 `ETag` 등으로 조건부 재검증해 변경 없으면 `304 Not Modified`로 재사용합니다. 반면 `no-store`는 개인정보·결제 응답처럼 **디스크/메모리 캐시에 아예 저장하지 말라**는 지시입니다.
---

## 브라우저 캐시 핵심 헤더

- **정적 해시 자산** (`app.a1b2c3.js`): `Cache-Control: public, max-age=31536000, immutable`
- **HTML 엔트리**: `Cache-Control: no-cache` + `ETag` (매번 서버에 조건부 재검증 `If-None-Match` → 변경 없으면 `304 Not Modified`)
- **민감한 응답**: `Cache-Control: no-store` (어디에도 저장 금지)

## HTTP/1.1 → HTTP/2 → HTTP/3

- **HTTP/2**: 단일 TCP 연결 위 **멀티플렉싱**으로 HTTP 레벨 HOL Blocking 해소 (단, TCP 패킷 손실 시 TCP 레벨 HOL Blocking 잔존)
- **HTTP/3 (QUIC)**: UDP 기반 QUIC으로 독립 스트림 전송 → TCP HOL Blocking까지 해소 및 0-RTT/1-RTT 빠른 핸드셰이크
