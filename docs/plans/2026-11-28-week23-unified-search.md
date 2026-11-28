# Week 23 Unified Search Implementation Plan

**Goal:** 검색어 하나로 Place뿐 아니라 Event와 Notice도 찾는다(SEARCH-04). Web과 App의 Search는 결과를 **Places · Events · Notices** 탭으로 나눠 보여 주고, 탭마다 찾은 개수를 단다.

**Architecture:** 통합 검색 API를 새로 만들지 않고, 이미 있는 목록 API에 `q`를 더한다. `GET /events`와 `GET /notices`가 `GET /places`와 같은 규칙으로 찾는다. 화면은 세 API를 같은 검색어로 함께 불러 개수를 탭에 달고, 연 탭의 목록만 보여 준다. 검색어를 낱말로 나누는 코드는 `common/search/SearchPatterns`로 옮겨 세 목록이 나눠 쓴다.

**Spec:** [docs/06-api-specification.md](../06-api-specification.md) `GET /events`, `GET /notices`, [MVP Feature Definition](../01-mvp-feature-definition.md)의 SEARCH-04.

## Global Constraints

- 검색 규칙은 Place 검색과 같다. 모든 낱말이 어느 한 칸에 들어 있어야 하고, 대소문자를 가리지 않으며, `%`, `_`, `\`는 글자 그대로 찾는다. 100자를 넘으면 400.
- Event는 제목, 설명, 장소 이름, 주소에서, Notice는 제목, 요약, 위치 이름에서 찾는다.
- 목록의 다른 규칙은 그대로다. 끝난 행사와 공지, 비공개 항목은 나오지 않고, 정렬도 목록과 같다(Event는 시작 순, Notice는 최근 순).
- `GET /places`와 지도의 검색 Marker(SEARCH-03)는 바꾸지 않는다. "Show on map"은 Places 탭에만 있다.
- 탭을 고르지 않았으면 결과가 있는 첫 탭(Places → Events → Notices)을 연다. 고른 탭은 비어 있어도 그대로 둔다.
- 이번에 하지 않는다: 최근 검색어, Event · Notice의 지도 검색 Marker.
- 커밋 메시지는 English.

---

### Task 1: Backend

- `SearchPatterns.of(q)`: 낱말마다 ILIKE 패턴 하나, 와일드카드 이스케이프, 100자 제한. `PlaceService`도 이것을 쓴다.
- `GET /events?q=`, `GET /notices?q=`: Mapper의 `listed` 조건에 패턴마다 `AND (… ILIKE …)`.

| 테스트 | 기대 |
|---|---|
| Event의 제목 · 설명 · 장소 이름 · 주소, 대소문자 | 각각 찾는다 |
| 낱말 두 개 | 둘 다 든 것만 |
| 끝난 · 비공개 Event, `when`과 함께 | 목록 규칙 그대로 |
| Notice의 제목 · 요약 · 위치 이름, `type`과 함께 | 각각 찾고 함께 좁힌다 |
| `%`, `_`, 공백뿐, 101자 | 글자 그대로 / 검색 안 함 / 400 |

### Task 2: Shared

- `SEARCH_TYPES`, `SearchType`, `SearchTotals`, `parseSearchType`, `openingSearchType`.

### Task 3: Web

- `/search?q=…&type=place|event|notice`. 모르는 `type`이나 마지막 뒤의 페이지는 404. `type` 없이 2쪽 이상이면 Places의 페이지다(탭 전의 주소가 그대로 열린다).
- `loadSearch`: 세 API를 함께 부르고, 연 탭만 요청한 페이지로 부른다.
- `SearchTabs`(링크, `aria-current`), `SearchResults`: 탭, 개수, 목록(PlaceCard · EventCard · NoticeCard), 페이지. 모두 0이면 "Nothing matches"와 Explore.

### Task 4: App

- `useSearchTotals(q)`: Places(`size=1`), Events, Notices의 total. 실패하면 탭은 숫자 없이 보인다.
- `SearchScreen`: 탭(`tablist`), Places는 지금의 `PlaceList`, Events · Notices는 Local의 `PagedList`. 행사와 공지는 상세 화면을 연다.

### Task 5: 문서

- API 명세, MVP 정의서(SEARCH-04, 주차별 Feature, Later에서 통합 검색을 뺀다), 루트 README의 Current Status.
