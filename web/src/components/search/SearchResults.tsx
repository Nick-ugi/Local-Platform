import type { SearchTotals } from "@queenstown/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { EventCard } from "@/components/local/EventCard";
import { NoticeCard } from "@/components/local/NoticeCard";
import { NearbyPlaces } from "@/components/place/NearbyPlaces";
import { Pagination } from "@/components/place/Pagination";
import { pageCount, searchPath } from "@/lib/places/listUrl";
import type { SearchTab } from "@/lib/search/loadSearch";
import { SearchTabs } from "./SearchTabs";

type Props = {
  /** The search words. */
  q: string;
  /** Counts from 1. */
  page: number;
  totals: SearchTotals;
  /** The tab shown and its page. */
  tab: SearchTab;
};

/**
 * The results of a search (wireframe m-search, SEARCH-04): tabs for places, events and notices with
 * how many each found, then the open tab — how many it holds, for places the way to see them on the
 * map (SEARCH-03), the items, and the way to its other pages. When nothing matches anywhere it says
 * so and points to Explore.
 */
export function SearchResults({ q, page, totals, tab }: Props) {
  const t = useTranslations("Search");
  const tState = useTranslations("State");

  if (totals.place + totals.event + totals.notice === 0) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-10 text-center md:px-8">
        <p className="text-neutral-600 [overflow-wrap:anywhere]">{t("emptyAll", { q })}</p>
        <Link href="/explore" className="rounded-lg border border-brand text-brand px-4 py-2 font-semibold">
          {tState("goToExplore")}
        </Link>
      </div>
    );
  }

  const { result } = tab;
  const path = searchPath(q, tab.type);
  return (
    <>
      <SearchTabs q={q} active={tab.type} totals={totals} />
      {result.total === 0 ? (
        <p className="px-4 py-10 text-center text-neutral-600 [overflow-wrap:anywhere] md:px-8">
          {t(`empty.${tab.type}`, { q })}
        </p>
      ) : (
        <>
          <div className="flex min-h-11 items-center justify-between gap-3 px-4 pt-2 md:px-8">
            <p className="text-sm text-neutral-600">{t("count", { count: result.total })}</p>
            {tab.type === "place" ? (
              <Link
                href={`/?${new URLSearchParams({ q })}`}
                className="flex min-h-11 items-center text-sm font-semibold underline underline-offset-2"
              >
                {t("showOnMap")}
              </Link>
            ) : null}
          </div>
          {tab.type === "place" ? (
            <NearbyPlaces
              query={{ category: null, q, page }}
              initial={tab.result}
              emptyText={t("empty.place", { q })}
            />
          ) : (
            <ul className="divide-y divide-neutral-200 border-y border-neutral-200 md:mx-8">
              {tab.type === "event"
                ? tab.result.items.map((event) => (
                    <li key={event.slug}>
                      <EventCard event={event} />
                    </li>
                  ))
                : tab.result.items.map((notice) => (
                    <li key={notice.slug}>
                      <NoticeCard notice={notice} />
                    </li>
                  ))}
            </ul>
          )}
        </>
      )}
      <Pagination path={path} page={page} pages={pageCount(result.total, result.size)} />
    </>
  );
}
