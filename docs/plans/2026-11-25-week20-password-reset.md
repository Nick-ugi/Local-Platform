# Week 20 Password Reset Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 비밀번호를 잊은 방문자가 운영자에게 연락하지 않고 스스로 새 비밀번호를 정한다. 이메일을 넣으면 30분 동안 한 번 쓸 수 있는 링크가 메일로 오고, 링크의 Web 화면에서 새 비밀번호를 정하면 모든 기기에서 로그아웃된다.

**Architecture:** Backend에 재설정 요청과 확인 API를 더한다. 토큰은 Refresh Token처럼 32바이트 임의 값이고 DB에는 SHA-256 해시만 둔다(새 테이블 `password_reset_token`, Flyway V2). 메일은 `Mailer` 하나로 보내고, 운영에서는 Brevo의 HTTP API, 키가 없으면 로그에 남긴다(개발에서만 링크까지). 링크는 Web의 `/reset-password`로 간다. App의 "Forgot your password?"는 Web의 `/forgot-password`를 연다.

**Tech Stack:** Spring Boot 4 `RestClient`(Brevo `POST https://api.brevo.com/v3/smtp/email`), Flyway, Next.js Route Handler, Expo `Linking`.

**Spec:** [docs/01-mvp-feature-definition.md](../01-mvp-feature-definition.md) 6장 Later의 "비밀번호 재설정", [docs/06-api-specification.md](../06-api-specification.md) 8장, 1장 오류와 TOO_MANY_REQUESTS.

## 메일 서비스

Brevo를 쓴다. 무료로 하루 300통이고, 도메인 없이 발신 주소 하나(예: Gmail 주소)를 인증하면 누구에게나 보낼 수 있다. HTTP API라서 Render 무료 서버가 막는 SMTP 포트(25, 465, 587)를 쓰지 않는다. 다른 서비스로 바꿀 때는 `Mailer`의 구현 하나만 바꾼다.

| 환경 변수 | 뜻 |
|---|---|
| `BREVO_API_KEY` | Brevo의 API 키. 없으면 메일을 보내지 않고 로그에 남긴다. |
| `MAIL_FROM` | 발신 주소. Brevo에서 인증한 주소. |
| `WEB_URL` | 메일의 링크가 가는 Web 주소(`https://...`). Web의 `SITE_URL`과 같다. |

## Global Constraints

- 재설정 요청은 계정이 있든 없든 같은 204다. 어떤 이메일이 가입했는지 알려 주지 않는다. 메일은 요청을 기다리지 않고 따로 보내, 응답 시간으로도 알 수 없게 한다.
- 토큰 원문은 메일에만 있다. DB에는 해시, 로그에는 운영(`prod`)에서 남기지 않는다.
- 토큰은 30분, 한 번만 쓴다. 새 비밀번호를 정하면 그 계정의 다른 재설정 토큰과 모든 Refresh Token이 무효가 된다.
- 요청은 로그인과 같은 한도(10분에 20번)를 주소와 이메일마다 센다.
- 공개 API와 지금 화면의 동작은 바꾸지 않는다. 커밋 메시지는 English.

## Review Focus

1. **계정이 있는지 새어 나간다.** 응답 코드, 본문, 시간이 계정 유무와 상관없이 같아야 한다. → Task 2
2. **링크를 다시 쓴다.** 쓴 토큰, 만료된 토큰, 다른 토큰이 나온 뒤의 옛 토큰은 모두 400이다. → Task 2
3. **비밀번호를 바꿔도 다른 기기가 로그인된 채다.** 바꾸면 모든 Refresh Token이 무효다. → Task 2
4. **토큰이 로그나 주소창 밖으로 샌다.** 운영 로그에 링크를 남기지 않는다. Web은 Referrer로 토큰을 보내지 않는다. → Task 1, Task 3

---

### Task 1: 메일

- `Mailer` 인터페이스(`send(to, subject, text, html)`), `BrevoMailer`(RestClient, 헤더 `api-key`), `LoggingMailer`(키가 없을 때: 개발은 본문까지, 운영은 "메일 설정 없음" 경고만).
- 메일 보내기는 별도 실행기(`mailExecutor`)에서 한다. 실패는 로그에만 남긴다.
- 테스트: Brevo 요청의 모양(받는 사람, 발신, 제목, 본문), 키가 없을 때 로그.

### Task 2: 재설정 API

| 테스트 | 기대 |
|---|---|
| 있는 이메일(대소문자 무관) | 204, 메일 한 통, 링크에 토큰 |
| 없는 이메일 | 같은 204, 메일 없음 |
| 확인: 맞는 토큰과 새 비밀번호 | 204, 새 비밀번호로 로그인, 옛 비밀번호는 401, 옛 Refresh Token은 401 |
| 같은 토큰 다시 | 400 `INVALID_RESET_TOKEN` |
| 30분 지난 토큰, 모르는 토큰 | 400 |
| 새 토큰을 받은 뒤 옛 토큰 | 400 |
| 짧은 비밀번호 | 400 `VALIDATION_FAILED` |
| 21번째 요청 | 429 |

### Task 3: Web 화면

- `/forgot-password`: 이메일 → "If an account uses that email, we've sent a link. It works for 30 minutes." 계정 유무와 상관없이 같은 문구.
- `/reset-password?token=`: 새 비밀번호 → 성공하면 Log in으로. 잘못된 링크는 새 링크를 받는 곳으로.
- Log in 아래 "Forgot your password?"는 `/forgot-password`로. 두 화면은 검색 엔진에 내지 않고, `Referrer-Policy: no-referrer`.

### Task 4: App

- 로그인 화면의 "Forgot your password?"가 Web의 `/forgot-password`를 기기 브라우저로 연다.

### Task 5: 문서와 배포 설정

- API 명세 8장, 오류 코드, `render.yaml`, `deploy/compose.yaml`, `deploy/.env.example`, backend README의 환경 변수, 루트 README의 Current Status.
