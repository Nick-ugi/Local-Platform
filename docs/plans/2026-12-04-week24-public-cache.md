# Week 24 Public Cache Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 무료 서버(0.1 CPU)가 같은 공개 데이터를 계속 다시 만들지 않게 한다. 공개 GET 응답은 브라우저와 Web 서버가 잠깐 들고 있고, 바뀌지 않았으면 본문 없이 304로 끝난다. 운영자가 고친 내용은 늦어도 1분 뒤에 보인다.

**Architecture:**

- Backend: 공개 GET(`/places`, `/events`, `/notices`, `/map/markers`, `/sitemap`)의 200 응답에 `Cache-Control: public, max-age=60`(Sitemap은 1시간)과 ETag를 붙인다. 같은 ETag로 다시 물으면 304. 로그인, Admin, 오류 응답은 지금처럼 `no-store`.
- Web 서버: 화면을 그릴 때 Backend에 묻는 공개 GET을 Next.js의 fetch 캐시에 60초 둔다(`next.revalidate`). 같은 장소 상세를 여러 방문자가 열어도 1분에 한 번만 묻는다.
- Web의 `/api/v1` 전달(브라우저의 지도 Marker 등): Backend의 `Cache-Control`과 `ETag`를 브라우저에 그대로 넘기고, 브라우저의 `If-None-Match`를 Backend에 넘겨 304를 돌려준다.

**Spec:** [docs/06-api-specification.md](../06-api-specification.md) 1장 공통 규칙.

## Global Constraints

- 사람마다 다른 응답(`/me`, `/auth`, `/admin`)은 어디서도 캐시하지 않는다.
- 오류(4xx, 5xx)는 캐시하지 않는다. 막 공개한 장소의 404가 1분 동안 남지 않게.
- 60초는 긴급 공지가 늦게 보이는 상한이다. 더 늘리지 않는다.
- App은 그대로다(Android의 fetch는 HTTP 캐시를 쓰지 않는다). 커밋 메시지는 English.

## Tasks

### Task 1: Backend

| 테스트 | 기대 |
|---|---|
| `GET /places`, `/places/{slug}`, `/events`, `/notices`, `/map/markers` 200 | `Cache-Control: public, max-age=60`, `ETag` |
| 같은 `If-None-Match` | 304, 본문 없음 |
| `GET /sitemap` | `max-age=3600` |
| 404, 400 | `Cache-Control`에 `no-store` |
| `/me`, `/admin` | 캐시 헤더 없음(지금처럼 `no-store`) |

### Task 2: Web

- 서버의 `apiGet`은 `next: { revalidate: 60 }`, 브라우저의 `apiGet`은 브라우저 캐시를 따른다(`no-store`를 뺀다).
- `/api/v1` 전달: `Cache-Control`, `ETag`를 넘기고 `If-None-Match`를 넘긴다. 304를 그대로 돌려준다.

### Task 3: 문서

- API 명세 1장, backend·web README, 루트 README의 Current Status.
