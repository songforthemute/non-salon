---
id: resume-profile
title: Resume & Project Highlights
keyword: Resume
category: resume
type: resume
related:
  - react-fiber
  - browser-rendering
  - typescript-type-system
tags:
  - Resume
  - Experience
  - Architecture
summary: 면접 전 빠르게 훑어볼 수 있는 핵심 경력, 프로젝트 의사결정, 그리고 각 경험과 연결된 기술 키워드 정리.
questions:
  - q: 본인이 추구하는 좋은 프론트엔드 설계 원칙을 프로젝트 사례와 함께 설명해주세요.
    a: |
      사용자·운영자·개발자가 **불필요하게 기억하고 판단해야 하는 인지 부하를 줄이는 설계**를 지향합니다.
      예를 들어 복잡한 조건 분기 로직을 Predicate 조합과 선언적 매핑으로 분리해 운영 변경 지점을 단일화하거나, 빌드 타임 WebP·크기 예약 및 결정적 Lighthouse CI를 구축해 성능 회귀를 자동 방지한 경험이 있습니다.
    followUps:
      - 그 구조가 오히려 과도한 추상화가 되지 않도록 세운 기준은 무엇인가요?
---

> 이 문서는 샘플 이력서 템플릿입니다. `songforthemute/studies` 저장소의 `resume/profile.md`에 실제 경력과 프로젝트 경험을 작성하면 자동으로 교체됩니다.

## Summary

- **Role:** Frontend / Web Software Engineer
- **Core Stack:** TypeScript, React, Next.js, Astro, Web Performance & Architecture
- **Focus:** 인지 부하를 줄이는 단순하고 실용적인 인터페이스 및 시스템 설계

## Key Projects

### non.salon Monorepo & Static Publishing Platform
- **Problem:** Notion 이미지 URL 만료, SEO/성능 회귀 감지 부재, 다중 앱 확장 한계
- **Action:** pnpm workspace 모노레포 전환, 빌드 타임 이미지 로컬화·WebP 변환, 실제 글 스냅샷 기반 11페이지 Lighthouse CI 구축(전 페이지 Performance·Accessibility 100)
- **Linked Keywords:** `Browser Rendering`, `TypeScript Types`, `React Fiber`
