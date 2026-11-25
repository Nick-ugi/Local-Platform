import { detailPath, type EventSummary, type NoticeSummary, type Page } from "@queenstown/shared";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { EventRow } from "@/local/EventRow";
import { NoticeRow } from "@/local/NoticeRow";
import { colors } from "@/ui/theme";

/** How many events and how many notices Search shows above the places. */
export const SEARCH_LOCAL_SIZE = 5;

export type Matches = { events: Page<EventSummary>; notices: Page<NoticeSummary> };

/**
 * The events and notices that match the search words, or null while they load. Search is about
 * places first: when these cannot be loaded the screen goes on with the places alone.
 */
export function useSearchMatches(q: string): Matches | null {
  const [matches, setMatches] = useState<{ q: string; found: Matches } | null>(null);

  useEffect(() => {
    if (q === "") {
      return;
    }
    const abort = new AbortController();
    const options = { signal: abort.signal };
    Promise.all([
      getEvents({ q, size: SEARCH_LOCAL_SIZE }, options),
      getNotices({ q, size: SEARCH_LOCAL_SIZE }, options),
    ]).then(
      ([events, notices]) => setMatches({ q, found: { events, notices } }),
      () => {
        if (!abort.signal.aborted) {
          setMatches(null);
        }
      },
    );
    return () => abort.abort();
  }, [q]);

  return matches?.q === q ? matches.found : null;
}

/** How many events and notices match, all told. */
export function matchCount(matches: Matches | null): number {
  return matches === null ? 0 : matches.events.total + matches.notices.total;
}

/**
 * The events and the notices that match, each under its heading, and a heading for the places
 * below them (wireframe m-search). Nothing when none match.
 */
export function SearchMatches({ matches, onOpen }: { matches: Matches | null; onOpen: (path: string) => void }) {
  const t = useTranslations("Search");
  const tPages = useTranslations("Pages");

  if (matches === null || matchCount(matches) === 0) {
    return null;
  }
  const { events, notices } = matches;

  return (
    <View>
      {events.total > 0 ? (
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            {tPages("events")}
          </Text>
          {events.items.map((event) => (
            <EventRow
              key={event.slug}
              event={event}
              onPress={() => onOpen(detailPath({ kind: "event", slug: event.slug }))}
            />
          ))}
          {events.total > events.items.length ? (
            <Text style={styles.more}>{t("shown", { shown: events.items.length, total: events.total })}</Text>
          ) : null}
        </View>
      ) : null}
      {notices.total > 0 ? (
        <View>
          <Text accessibilityRole="header" style={styles.title}>
            {tPages("notices")}
          </Text>
          {notices.items.map((notice) => (
            <NoticeRow
              key={notice.slug}
              notice={notice}
              onPress={() => onOpen(detailPath({ kind: "notice", slug: notice.slug }))}
            />
          ))}
          {notices.total > notices.items.length ? (
            <Text style={styles.more}>{t("shown", { shown: notices.items.length, total: notices.total })}</Text>
          ) : null}
        </View>
      ) : null}
      <Text accessibilityRole="header" style={styles.title}>
        {t("places")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    color: colors.muted,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 4,
  },
  more: { fontSize: 14, color: colors.muted, paddingHorizontal: 16, paddingTop: 8 },
});
