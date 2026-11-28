import {
  type EventSummary,
  type NoticeSummary,
  openingSearchType,
  type Page,
  type PlaceSummary,
  parseSearchType,
  type SearchTotals,
  type SearchType,
} from "@queenstown/shared";
import { getEvents } from "@/lib/api/events";
import { getNotices } from "@/lib/api/notices";
import { getPlaces } from "@/lib/api/places";
import { readFilter } from "@/lib/local/listUrl";
import { parsePage } from "@/lib/places/listUrl";

type Param = string | string[] | undefined;

/** The results of one tab: the page it shows. */
export type SearchTab =
  | { type: "place"; result: Page<PlaceSummary> }
  | { type: "event"; result: Page<EventSummary> }
  | { type: "notice"; result: Page<NoticeSummary> };

export interface SearchView {
  q: string;
  /** Counts from 1. */
  page: number;
  /** The tab in the URL, or null when the screen picked one. */
  requested: SearchType | null;
  totals: SearchTotals;
  tab: SearchTab;
}

const isSearchType = (value: string): value is SearchType => parseSearchType(value) !== null;

/**
 * Searches places, events and notices with the same words (SEARCH-04), for the server to draw. All
 * three are asked at once, so each tab shows how many it found. The tab is the one in ?type=, or
 * else the first with results; ?page= is a page of that tab (of places when there is no ?type=).
 *
 * Null means the URL names no page of the search — a tab or page that is not one, or a page past the
 * end — and the screen answers 404.
 */
export async function loadSearch(q: string, typeParam: Param, pageParam: Param): Promise<SearchView | null> {
  const picked = readFilter(typeParam, isSearchType);
  const page = parsePage(pageParam);
  if (picked === undefined || page === null) {
    return null;
  }
  // A later page without a tab is a page of places, as search addresses were before the tabs.
  const requested = picked ?? (page > 1 ? "place" : null);
  const pageOf = (type: SearchType) => (type === requested ? page : 1);
  const [places, events, notices] = await Promise.all([
    getPlaces({ category: null, q, page: pageOf("place") }),
    getEvents({ q, page: pageOf("event") }),
    getNotices({ q, page: pageOf("notice") }),
  ]);
  const totals: SearchTotals = { place: places.total, event: events.total, notice: notices.total };
  const type = openingSearchType(requested, totals);

  const tab: SearchTab =
    type === "place"
      ? { type, result: places }
      : type === "event"
        ? { type, result: events }
        : { type, result: notices };
  if (page > 1 && tab.result.items.length === 0) {
    return null;
  }
  return { q, page, requested, totals, tab };
}
