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
      - Credentials(쿠키)를 포함한 CORS 요청에서 Access-Control-Allow-Origin에 `*`를 쓸 수 없는 이유는?
      - Cache-Control의 max-age=0과 no-store의 차이는 무엇인가요?
---

## 브라우저 캐시 핵심 헤더

- **정적 해시 자산** (`app.a1b2c3.js`): `Cache-Control: public, max-age=31536000, immutable`
- **HTML 엔트리**: `Cache-Control: no-cache` + `ETag` (매번 서버에 조건부 재검증 `If-None-Match` → 변경 없으면 `304 Not Modified`)
- **민감한 응답**: `Cache-Control: no-store` (어디에도 저장 금지)

## HTTP/1.1 → HTTP/2 → HTTP/3

- **HTTP/2**: 단일 TCP 연결 위 **멀티플렉싱**으로 HTTP 레벨 HOL Blocking 해소 (단, TCP 패킷 손실 시 TCP 레벨 HOL Blocking 잔존)
- **HTTP/3 (QUIC)**: UDP 기반 QUIC으로 독립 스트림 전송 → TCP HOL Blocking까지 해소 및 0-RTT/1-RTT 빠른 핸드셰이크
