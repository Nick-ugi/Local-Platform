# Week 21 Web Visitor Address Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Render에 배포해도 로그인·가입·재설정·계정 삭제의 시도 제한이 Web 방문자마다 따로 걸린다. 한 사람이 Web으로 가입 한도를 다 써서 다른 방문자의 가입을 막거나, 한 계정에 틀린 비밀번호를 넣어 그 계정의 Web 로그인을 모두 막을 수 없다.

**Architecture:** 서버 1대 구성(Caddy)에서는 Web이 Docker 내부망으로 API를 불러, API가 Web이 넘긴 `X-Forwarded-For`를 믿는다. Render에서는 Web이 API의 공개 주소로 부르고, Render의 프록시가 그 뒤에 Web 서버의 공개 주소를 붙인다. API(Tomcat)는 사설 대역 프록시만 믿으니 모든 Web 방문자가 Web 서버 주소 하나로 세어진다. 그래서 Web과 API가 나눠 가진 비밀 값(`WEB_PROXY_SECRET`)을 둔다. Web은 방문자 주소를 `X-Visitor-Address`에, 비밀 값을 `X-Web-Proxy-Secret`에 넣는다. API는 비밀 값이 맞을 때만 그 주소로 센다.

**Tech Stack:** Spring Boot 4, Next.js Route Handler, Render Blueprint `fromService.envVarKey`.

**Spec:** [docs/06-api-specification.md](../06-api-specification.md) 1장 TOO_MANY_REQUESTS, 19주차에 정리한 개선 후보 3번.

## Global Constraints

- 비밀 값이 없거나 틀리면 `X-Visitor-Address`는 무시하고 지금처럼 센다(연결 주소, 믿는 프록시의 `X-Forwarded-For`). 방문자가 API에 직접 헤더를 넣어 주소를 바꿀 수 없다.
- 비밀 값은 고정 시간으로 비교한다. 브라우저와 로그에 내보내지 않는다(`NEXT_PUBLIC_` 아님).
- 주소는 IP 모양(숫자, 16진수, `.`, `:`, 45자 이내)일 때만 쓴다. 횟수를 세는 열쇠라서 아무 문자열이나 받지 않는다.
- 서버 1대 구성과 로컬 개발은 설정 없이 지금처럼 동작한다.
- 공개 API와 화면은 바꾸지 않는다. 커밋 메시지는 English.

## Review Focus

1. **방문자가 주소를 고른다.** 비밀 값 없이 보낸 `X-Visitor-Address`는 무시된다. → Task 1
2. **비밀 값이 샌다.** Web은 Backend에만 보낸다. → Task 2

---

### Task 1: API

- `ClientAddress.of(request)`: 비밀 값이 설정되어 있고 `X-Web-Proxy-Secret`이 맞으며 `X-Visitor-Address`가 IP 모양이면 그 주소, 아니면 `request.getRemoteAddr()`.
- 로그인, 가입, 재설정 요청, 계정 삭제가 이것으로 센다.
- 설정 `app.web-proxy-secret: ${WEB_PROXY_SECRET:}`.

| 테스트 | 기대 |
|---|---|
| 맞는 비밀 값과 두 방문자 주소, 같은 연결 주소 | 따로 센다(21번째에 각자 429, 셋째는 401) |
| 틀린 비밀 값 | 연결 주소로 센다 |
| 비밀 값 설정 없음 | 헤더를 무시한다 |
| IP 모양이 아닌 주소 | 연결 주소로 센다 |

### Task 2: Web

- `backendVisitorHeaders(request)`: `X-Forwarded-For`(서버 1대 구성), `WEB_PROXY_SECRET`이 있으면 `X-Visitor-Address`와 `X-Web-Proxy-Secret`. 로그인·가입, 재설정, 계정 삭제가 쓴다.

### Task 3: 배포 설정과 문서

- `render.yaml`: API의 `WEB_PROXY_SECRET`은 `generateValue`, Web은 `fromService`로 같은 값.
- backend README, `docs/07-deployment.md`, 루트 README의 Current Status.
