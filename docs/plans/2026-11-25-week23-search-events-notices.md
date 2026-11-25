# Week 23 Search Events and Notices Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Search가 장소만이 아니라 진행 중이거나 다가오는 행사와 공지도 찾는다. "market"을 찾으면 Remarkables Market 행사가, "Beach Street"를 찾으면 New Year's Eve 도로 통제 공지가 함께 나온다.

**Architecture:** `GET /events`와 `GET /notices`가 `/places`와 같은 `q`를 받는다. 낱말을 나누고 모든 낱말이 어딘가에 들어 있는 것을 찾는 규칙을 공통 클래스(`SearchWords`)로 옮겨 셋이 함께 쓴다. Web과 App의 Search는 장소 목록 위에 맞는 행사와 공지를 각각 몇 개까지 보여 준다.

**Spec:** [docs/06-api-specification.md](../06-api-specification.md) 8장의 `/places` 검색 규칙, [docs/01-mvp-feature-definition.md](../01-mvp-feature-definition.md) SEARCH-01 ~ SEARCH-03.

## Global Constraints

- 검색 규칙은 `/places`와 같다: 공백으로 낱말을 나누고, 대소문자를 가리지 않고, `%`, `_`, `\`는 글자 그대로, 100자까지, 공백뿐이면 검색하지 않는다.
- 행사는 제목, 설명, 장소 이름, 주소에서, 공지는 제목, 요약, 위치 설명에서 찾는다.
- 목록의 기준(끝나지 않은 것만, 정렬)은 그대로다. 검색은 그 목록을 좁힐 뿐이다.
- 지도로 보기(SEARCH-03)는 지금처럼 장소만이다.
- 공개 API는 파라미터를 더할 뿐 바꾸지 않는다. 커밋 메시지는 English.

## Tasks

### Task 1: Backend

| 테스트 | 기대 |
|---|---|
| `/events?q=market` | 제목이나 장소에 market이 든 행사만, 끝난 행사는 없음 |
| `/events?q=` 두 낱말 | 둘 다 든 행사만 |
| `/notices?q=beach street` | 위치 설명에 든 공지 |
| `q` 101자 | 400 `VALIDATION_FAILED`, field `q` |
| `%` | 글자 그대로 |

### Task 2: Web

- `/search?q=`: 첫 페이지에서 행사와 공지를 각각 5개까지(Events, Notices 제목과 함께), 그 아래 장소. 더 있으면 "Showing 5 of N".
- 셋 다 없으면 "Nothing matches", 장소만 없으면 "No places match".
- 입력란 이름과 안내 문구를 "places, events and notices"로.

### Task 3: App

- Search 화면이 같은 것을 장소 목록의 머리에 보여 준다. 행이나 공지를 누르면 그 상세로.

### Task 4: 문서

- API 명세 8장(`/events`, `/notices`의 `q`), 루트 README의 Current Status.
