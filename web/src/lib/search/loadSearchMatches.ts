import type { EventSummary, NoticeSummary, Page } from "@queenstown/shared";
import { getEvents } from "@/lib/api/events";
import { getNotices } from "@/lib/api/notices";

/** How many events and how many notices Search shows above the places. */
export const SEARCH_LOCAL_SIZE = 5;

export type SearchMatches = { events: Page<EventSummary>; notices: Page<NoticeSummary> };

/** The events and notices that match the search words: on or to come, and not ended. */
export async function loadSearchMatches(q: string): Promise<SearchMatches> {
  const [events, notices] = await Promise.all([
    getEvents({ q, size: SEARCH_LOCAL_SIZE }),
    getNotices({ q, size: SEARCH_LOCAL_SIZE }),
  ]);
  return { events, notices };
}
