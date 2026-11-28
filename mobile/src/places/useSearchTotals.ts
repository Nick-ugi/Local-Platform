import type { SearchTotals } from "@queenstown/shared";
import { useEffect, useState } from "react";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { getPlaces } from "@/api/places";

/**
 * How many places, events and notices a search finds (SEARCH-04), for the tabs. Null until all three
 * answer, and null again when one of them fails: the tabs then go without numbers.
 */
export function useSearchTotals(q: string): { totals: SearchTotals | null; settled: boolean } {
  const [state, setState] = useState<{ q: string; totals: SearchTotals | null } | null>(null);

  useEffect(() => {
    if (q === "") {
      return;
    }
    const controller = new AbortController();
    const options = { signal: controller.signal };
    Promise.all([
      // One place is enough: only the total is read here, and the Places tab asks for its own list.
      getPlaces({ category: null, q, size: 1 }, options),
      getEvents({ q }, options),
      getNotices({ q }, options),
    ]).then(
      ([places, events, notices]) => {
        if (!controller.signal.aborted) {
          setState({ q, totals: { place: places.total, event: events.total, notice: notices.total } });
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setState({ q, totals: null });
        }
      },
    );
    return () => controller.abort();
  }, [q]);

  const settled = state !== null && state.q === q;
  return { totals: settled ? state.totals : null, settled };
}
