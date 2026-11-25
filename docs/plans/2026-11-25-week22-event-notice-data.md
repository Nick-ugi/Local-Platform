# Week 22 Event and Notice Data Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 비어 있던 `events.csv`와 `notices.csv`에 공식 출처에서 확인한 이번 여름(2026년 11월 ~ 2027년 4월)의 행사와 도로 통제 공지를 넣는다. MVP 목표는 각각 10개 이상이다.

**Architecture:** 데이터는 지금처럼 CSV와 `load-seed.sh`로 올린다. 새 코드는 시각이 없는 행사를 위한 표시 하나다. 공식 페이지에 날짜만 있는 행사는 그날 0시부터 다음 날 0시까지로 적고, 화면은 이런 "하루 종일" 행사에 시각을 붙이지 않는다("Sat 7 Feb").

**Spec:** [backend/seed/README.md](../../backend/seed/README.md) "지켜야 할 것", [docs/01-mvp-feature-definition.md](../01-mvp-feature-definition.md)의 데이터 목표.

## 출처

| 출처 | 쓰는 것 |
|---|---|
| QLDC Scheduled Event Road Closures | 도로 통제 공지, 그날의 행사 확인 |
| Queenstown NZ(지역 관광 기구) Summer Events Guide와 행사 페이지 | 행사 날짜, 장소, 좌표 |
| 행사 공식 사이트(Christmas Show, Queenstown Central, Remarkables Market, QLDC Libraries, Coronet Peak Hill Climb) | 시각과 장소 |

## Global Constraints

- 공식 페이지에서 읽은 것만 적는다. 시각이 없으면 지어내지 않고 하루 종일로 적는다. 장소나 날짜가 확실하지 않은 행사(지난해 일정만 있는 것, 장소가 없는 것)는 넣지 않는다.
- 서비스 지역(Queenstown에서 50km) 밖의 Wānaka 행사와 공지는 넣지 않는다.
- 좌표는 출처 페이지의 좌표, 없으면 `places.csv`(OpenStreetMap)의 같은 장소나 가까운 주소. 위치가 불확실한 공지는 좌표를 비워 목록에만 낸다.
- 요약은 원문을 옮기지 않고 짧게 쓴다. 커밋 메시지는 English.

## Tasks

### Task 1: 하루 종일 행사 표시

- `formatEventWhen`: 시작이 그날 0시이고 끝이 다음 날 0시면 "Sat 7 Feb"(상세는 연도까지). 여러 날은 지금처럼 "25 Feb - 28 Feb".
- 테스트: 하루 종일, 여러 날 0시~0시, 0시에 시작해 끝이 없는 행사는 그대로.

### Task 2: 데이터

- `events.csv` 12개, `notices.csv`는 공식 원문으로 확인한 만큼.
- 로컬 DB에 `load-seed.sh`로 올려 거부되는 줄이 없는지, 다시 올려도 바뀌는 것이 없는지 확인한다.

### Task 3: 문서

- seed README에 하루 종일 행사를 적는 법, 루트 README의 Current Status.
