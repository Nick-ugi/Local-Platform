import type { Page, PlaceSummary } from "@queenstown/shared";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { EventCard } from "@/components/local/EventCard";
import { NoticeCard } from "@/components/local/NoticeCard";
import { NearbyPlaces } from "@/components/place/NearbyPlaces";
import { Pagination } from "@/components/place/Pagination";
import { type ListQuery, pageCount, searchPath } from "@/lib/places/listUrl";
import type { SearchMatches } from "@/lib/search/loadSearchMatches";

type Props = {
  /** The search the URL names. Its `q` is the keyword. */
  query: ListQuery;
  result: Page<PlaceSummary>;
  /** The events and notices that match, shown above the places on the first page; null on later pages. */
  matches?: SearchMatches | null;
};

/**
 * The results of a search (wireframe m-search): the events and notices that match, then how many
 * places match, the way to see them on the map (SEARCH-03), the places, and the way to the other
 * pages. When nothing matches it says so and points to Explore.
 */
export function SearchResults({ query, result, matches = null }: Props) {
  const t = useTranslations("Search");
  const tState = useTranslations("State");
  const tPages = useTranslations("Pages");
  const q = query.q ?? "";
  const events = matches?.events;
  const notices = matches?.notices;
  const others = (events?.total ?? 0) + (notices?.total ?? 0);

  if (result.total === 0 && others === 0) {
    return (
      <div className="flex flex-col items-center gap-4 px-4 py-10 text-center md:px-8">
        <p className="text-neutral-600 [overflow-wrap:anywhere]">{t("nothing", { q })}</p>
        <Link href="/explore" className="rounded-lg border border-brand text-brand px-4 py-2 font-semibold">
          {tState("goToExplore")}
        </Link>
      </div>
    );
  }

  return (
    <>
      {events && events.total > 0 ? (
        <section aria-labelledby="search-events" className="pt-2">
          <h2 id="search-events" className="px-4 pt-2 text-lg font-bold md:px-8">
            {tPages("events")}
          </h2>
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {events.items.map((event) => (
              <li key={event.slug}>
                <EventCard event={event} heading="h3" />
              </li>
            ))}
          </ul>
          {events.total > events.items.length ? (
            <p className="px-4 text-sm text-neutral-600 md:px-8">
              {t("shown", { shown: events.items.length, total: events.total })}
            </p>
          ) : null}
        </section>
      ) : null}
      {notices && notices.total > 0 ? (
        <section aria-labelledby="search-notices" className="pt-2">
          <h2 id="search-notices" className="px-4 pt-2 text-lg font-bold md:px-8">
            {tPages("notices")}
          </h2>
          <ul className="divide-y divide-neutral-200 border-y border-neutral-200">
            {notices.items.map((notice) => (
              <li key={notice.slug}>
                <NoticeCard notice={notice} heading="h3" />
              </li>
            ))}
          </ul>
          {notices.total > notices.items.length ? (
            <p className="px-4 text-sm text-neutral-600 md:px-8">
              {t("shown", { shown: notices.items.length, total: notices.total })}
            </p>
          ) : null}
        </section>
      ) : null}
      {others > 0 ? (
        <h2 className="px-4 pt-4 text-lg font-bold md:px-8">{t("places")}</h2>
      ) : null}
      {result.total === 0 ? (
        <p className="px-4 py-6 text-neutral-600 [overflow-wrap:anywhere] md:px-8">{t("empty", { q })}</p>
      ) : (
        <>
          <div className="flex items-center justify-between gap-3 px-4 pt-2 md:px-8">
            <p className="text-sm text-neutral-600">{t("count", { count: result.total })}</p>
            <Link
              href={`/?${new URLSearchParams({ q })}`}
              className="flex min-h-11 items-center text-sm font-semibold underline underline-offset-2"
            >
              {t("showOnMap")}
            </Link>
          </div>
          <NearbyPlaces query={query} initial={result} emptyText={t("empty", { q })} />
          <Pagination path={searchPath(q)} page={query.page} pages={pageCount(result.total, result.size)} />
        </>
      )}
    </>
  );
}
