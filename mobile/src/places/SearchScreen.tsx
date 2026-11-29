import {
  detailPath,
  type EventSummary,
  MAX_QUERY_LENGTH,
  type NoticeSummary,
  normalizeQuery,
  openingSearchType,
  SEARCH_TYPES,
  type SearchType,
} from "@queenstown/shared";
import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from "react-native";
import { useTranslations } from "use-intl";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { EventRow } from "@/local/EventRow";
import { PagedList } from "@/local/LocalScreen";
import { NoticeRow } from "@/local/NoticeRow";
import { LoadingMessage } from "@/ui/LoadingMessage";
import { StateMessage } from "@/ui/StateMessage";
import { Icon } from "@/ui/Icon";
import { colors, TOUCH } from "@/ui/theme";
import { usePagedList } from "@/ui/usePagedList";
import { PlaceList } from "./PlaceList";
import { RecentlyViewed } from "./RecentlyViewed";
import { useSearchTotals } from "./useSearchTotals";

type Props = {
  /** The search words the route names, already normalised, or "" before a search. */
  q: string;
  /** Called with new search words, normalised and not empty. */
  onSubmit: (q: string) => void;
  /** Opens a place: a result, or one seen lately. */
  onOpen: (place: { slug: string }) => void;
  /** Opens the page of an event or a notice found, such as /events/night-market. */
  onOpenPath: (path: string) => void;
  onExplore: () => void;
  /** Shows the results on the map (SEARCH-03). */
  onShowOnMap: (q: string) => void;
  /** Changes each time the screen comes back into view, so "Recently viewed" is read again. */
  recentKey?: number;
};

/**
 * Search (SEARCH-01 ~ SEARCH-04, wireframe m-search): a box to type in at the top, then tabs for the
 * places, events and notices that match, each with how many. The tab opens on the first kind with
 * results until one is picked. Places come nearest first with "Show on map" (SEARCH-03). When nothing
 * matches anywhere it says so and points to Explore. Before a search it shows the places seen lately.
 */
export function SearchScreen({ q, onSubmit, onOpen, onOpenPath, onExplore, onShowOnMap, recentKey }: Props) {
  const t = useTranslations("Search");
  const [value, setValue] = useState(q);
  const input = useRef<TextInputInstance>(null);

  function submit() {
    const words = normalizeQuery(value);
    // Nothing to look for: stay on the screen.
    if (words !== "") {
      onSubmit(words);
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.box}>
        <TextInput
          ref={input}
          value={value}
          onChangeText={setValue}
          onSubmitEditing={submit}
          placeholder={t("label")}
          accessibilityLabel={t("label")}
          maxLength={MAX_QUERY_LENGTH}
          returnKeyType="search"
          autoFocus={q === ""}
          autoCorrect={false}
          style={styles.input}
        />
        {value !== "" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("clear")}
            onPress={() => {
              setValue("");
              input.current?.focus();
            }}
            style={styles.clear}
          >
            <Icon name="close-circle" size={20} color={colors.faint} />
          </Pressable>
        ) : null}
      </View>
      {q === "" ? (
        <ScrollView keyboardShouldPersistTaps="handled">
          <RecentlyViewed onOpen={onOpen} refreshKey={recentKey} />
          <StateMessage text={t("hint")} />
        </ScrollView>
      ) : (
        <Results q={q} onOpen={onOpen} onOpenPath={onOpenPath} onExplore={onExplore} onShowOnMap={onShowOnMap} />
      )}
    </View>
  );
}

/** The tabs of a search and the open one. */
function Results({
  q,
  onOpen,
  onOpenPath,
  onExplore,
  onShowOnMap,
}: Pick<Props, "q" | "onOpen" | "onOpenPath" | "onExplore" | "onShowOnMap">) {
  const t = useTranslations("Search");
  const tState = useTranslations("State");
  const { totals, settled } = useSearchTotals(q);
  const [picked, setPicked] = useState<SearchType | null>(null);

  // Until the numbers come there is no telling which tab has results.
  if (!settled && picked === null) {
    return <LoadingMessage />;
  }
  if (totals && totals.place + totals.event + totals.notice === 0) {
    return <StateMessage text={t("emptyAll", { q })} actions={[{ label: tState("goToExplore"), onPress: onExplore }]} />;
  }
  const active = totals ? openingSearchType(picked, totals) : (picked ?? "place");

  return (
    <View style={styles.results}>
      <View accessibilityRole="tablist" accessibilityLabel={t("tabs")} style={styles.tabs}>
        {SEARCH_TYPES.map((type) => (
          <Pressable
            key={type}
            accessibilityRole="tab"
            accessibilityState={{ selected: active === type }}
            onPress={() => setPicked(type)}
            style={[styles.tab, active === type && styles.tabOn]}
          >
            <Text style={[styles.tabText, active === type && styles.tabTextOn]}>
              {totals ? t(`tab.${type}`, { count: totals[type] }) : t(`tabName.${type}`)}
            </Text>
          </Pressable>
        ))}
      </View>
      {active === "place" ? (
        <PlaceList
          query={{ category: null, q }}
          countText={(count) => t("count", { count })}
          countAction={
            <Pressable accessibilityRole="button" onPress={() => onShowOnMap(q)} style={styles.showOnMap}>
              <Text style={styles.showOnMapText}>{t("showOnMap")}</Text>
            </Pressable>
          }
          empty={<StateMessage text={t("empty.place", { q })} />}
          onOpen={onOpen}
        />
      ) : active === "event" ? (
        <EventResults q={q} onOpenPath={onOpenPath} />
      ) : (
        <NoticeResults q={q} onOpenPath={onOpenPath} />
      )}
    </View>
  );
}

const eventKey = (event: EventSummary) => event.slug;
const noticeKey = (notice: NoticeSummary) => notice.slug;

function Count({ total }: { total: number }) {
  const t = useTranslations("Search");
  return total > 0 ? <Text style={styles.count}>{t("count", { count: total })}</Text> : null;
}

/** The events that match, on or to come, earliest first. */
function EventResults({ q, onOpenPath }: { q: string; onOpenPath: (path: string) => void }) {
  const t = useTranslations("Search");
  const load = useCallback((page: number, signal: AbortSignal) => getEvents({ q, page }, { signal }), [q]);
  const list = usePagedList(`search-events|${q}`, load, eventKey);
  return (
    <PagedList
      list={list}
      chips={list.status === "ready" ? <Count total={list.total} /> : undefined}
      empty={<StateMessage text={t("empty.event", { q })} />}
      keyOf={eventKey}
      renderRow={(event: EventSummary) => (
        <EventRow event={event} onPress={() => onOpenPath(detailPath({ kind: "event", slug: event.slug }))} />
      )}
    />
  );
}

/** The current notices that match, latest first. */
function NoticeResults({ q, onOpenPath }: { q: string; onOpenPath: (path: string) => void }) {
  const t = useTranslations("Search");
  const load = useCallback((page: number, signal: AbortSignal) => getNotices({ q, page }, { signal }), [q]);
  const list = usePagedList(`search-notices|${q}`, load, noticeKey);
  return (
    <PagedList
      list={list}
      chips={list.status === "ready" ? <Count total={list.total} /> : undefined}
      empty={<StateMessage text={t("empty.notice", { q })} />}
      keyOf={noticeKey}
      renderRow={(notice: NoticeSummary) => (
        <NoticeRow notice={notice} onPress={() => onOpenPath(detailPath({ kind: "notice", slug: notice.slug }))} />
      )}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  box: {
    minHeight: TOUCH,
    margin: 16,
    marginBottom: 8,
    paddingLeft: 16,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: TOUCH / 2,
    borderWidth: 1,
    borderColor: colors.brand,
  },
  input: { flex: 1, fontSize: 16, color: colors.text, paddingVertical: 8 },
  clear: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  results: { flex: 1 },
  tabs: { flexDirection: "row", marginHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: {
    flex: 1,
    minHeight: TOUCH,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 3,
    borderBottomColor: "transparent",
  },
  tabOn: { borderBottomColor: colors.brand },
  tabText: { fontSize: 14, fontWeight: "600", color: colors.muted },
  tabTextOn: { color: colors.brand },
  count: { fontSize: 14, color: colors.muted, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 4 },
  showOnMap: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 8, paddingTop: 8 },
  showOnMapText: { fontSize: 14, fontWeight: "600", color: colors.text, textDecorationLine: "underline" },
});
