# Week 25 Opening Hours: Daylight Saving and Public Holidays Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 장소의 "지금 영업 중" 표시(PLACE-07)가 두 경우에 틀리지 않게 한다.

1. **서머타임이 바뀌는 밤.** 9월 마지막 일요일 02:00에 시계가 03:00으로, 4월 첫 일요일 03:00에 02:00으로 간다. 지금은 벽시계 분으로 남은 시간을 세서, 그 밤에 새벽까지 여는 곳의 "Closes soon"이 1시간 일찍 또는 늦게 뜬다.
2. **공휴일.** OpenStreetMap의 `PH`(Public Holiday) 규칙을 지금은 버린다. "Mo-Fr 09:00-17:00; PH off"인 곳이 Christmas Day에도 "Open"으로 보이고, "Sa,Su,PH 08:00-18:00"인 곳은 공휴일인 월요일에 평일 시간으로 보인다.

**Architecture:** 모두 `shared/src/hours.ts` 안에서 고친다. Web과 App은 같은 함수를 쓰므로 화면 코드는 그대로다.

- 남은 시간은 실제 시각(UTC)의 차이로 센다. 벽시계 차이에서 그 사이 바뀐 UTC offset을 뺀다(`Intl`의 `longOffset`).
- `PH` 규칙은 요일과 따로 "공휴일 시간"으로 읽는다. 오늘(과 앞으로의 날)이 뉴질랜드 전국 공휴일이면 그 요일 대신 공휴일 시간을 쓴다. `PH` 규칙이 없는 곳은 지금처럼 요일 시간이다(OpenStreetMap의 뜻: 말하지 않음).
- 공휴일은 계산한다: New Year(2일), Waitangi, Good Friday, Easter Monday, ANZAC, King's Birthday, Matariki(법이 정한 날짜표 2022~2035), Labour Day, Christmas, Boxing Day. 주말에 걸리면 Employment New Zealand의 규칙대로 월요일(또는 화요일)로 옮긴다(Mondayisation).
- 상세의 영업시간 목록에 "Public holidays · Closed"처럼 한 줄을 더한다.

**Not in this week:** 지역 기념일(Otago·Southland Anniversary Day)은 넣지 않는다. 지역마다 지키는 날이 달라, 틀리게 넣느니 요일 시간으로 둔다. Matariki 표가 없는 해(2036년~)는 Matariki를 빼고 나머지 공휴일만 센다.

## Tasks

### Task 1: 공휴일 (`shared/src/holidays.ts`)

| 테스트 | 기대 |
|---|---|
| 2026년 | 1/1, 1/2, 2/6, 4/3, 4/6, 4/27(ANZAC 토→월), 6/1, 7/10, 10/26, 12/25, 12/28(Boxing 토→월) |
| 2027년 Christmas 토, Boxing 일 | 12/27, 12/28 |
| 2022년 Waitangi 일 | 2/7 |

### Task 2: 영업시간

| 테스트 | 기대 |
|---|---|
| "Mo-Fr 09:00-17:00; PH off", 2026년 Christmas(금) 10:00 | Closed, 다음 영업 Tue 9:00 am(월요일 12/28은 Boxing Day의 대체 공휴일) |
| "Mo-Fr 07:00-18:00; Sa,Su,PH 08:00-18:00", Labour Day(월) 07:30 | Closed, 8:00 am |
| `PH` 규칙 없음, 공휴일 | 요일 시간 그대로 |
| 4월 서머타임이 끝나는 밤 첫 02:40, 03:00에 닫는 곳 | 벽시계로는 20분이지만 실제 80분이라 soon이 아님 |
| 9월 서머타임이 시작되는 밤 01:45, 03:15에 닫는 곳 | 벽시계로는 90분이지만 실제 30분이라 soon |
| 상세 목록 | "Public holidays · Closed" |

### Task 3: 문서

- 루트 README의 Current Status.
