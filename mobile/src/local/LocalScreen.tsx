import {
  detailPath,
  EVENT_PERIODS,
  type EventPeriod,
  type EventSummary,
  NOTICE_TYPES,
  type NoticeSummary,
  type NoticeType,
} from "@queenstown/shared";
import { type ReactElement, useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { useTranslations } from "use-intl";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { Chips } from "@/ui/Chips";
import { LoadingMessage } from "@/ui/LoadingMessage";
import { StateMessage } from "@/ui/StateMessage";
import { colors, TOUCH } from "@/ui/theme";
import { type PagedListState, usePagedList } from "@/ui/usePagedList";
import { EventRow } from "./EventRow";
import { NoticeRow } from "./NoticeRow";

type Section = "events" | "notices";


const eventKey = (event: EventSummary) => event.slug;
const noticeKey = (notice: NoticeSummary) => notice.slug;

/**
 * The Local tab (APP-01, wireframes m-notices and m-events): Notices and Events, one at a time,
 * opening on Notices (docs/02-information-architecture.md, as the web's Local). Notices are the
 * current ones, latest first, narrowed to a type (NOTICE-01, NOTICE-06); events are those on or to
 * come, earliest first, narrowed to today, this week or this month (EVENT-01, EVENT-02).
 */
export function LocalScreen({ onOpen }: { onOpen: (path: string) => void }) {
  const t = useTranslations("Local");
  const [section, setSection] = useState<Section>("notices");

  return (
    <View style={styles.container}>
      <View accessibilityRole="tablist" accessibilityLabel={t("sections")} style={styles.sections}>
        {(["notices", "events"] as const).map((key) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityState={{ selected: section === key }}
            onPress={() => setSection(key)}
            style={[styles.section, section === key && styles.sectionOn]}
          >
            <Text style={[styles.sectionText, section === key && styles.sectionTextOn]}>{t(key)}</Text>
          </Pressable>
        ))}
      </View>
      {section === "notices" ? <NoticeList onOpen={onOpen} /> : <EventList onOpen={onOpen} />}
    </View>
  );
}

function EventList({ onOpen }: { onOpen: (path: string) => void }) {
  const t = useTranslations("Local");
  const [when, setWhen] = useState<EventPeriod | null>(null);
  const load = useCallback((page: number, signal: AbortSignal) => getEvents({ when, page }, { signal }), [when]);
  const list = usePagedList(`events|${when ?? "all"}`, load, eventKey);

  const chips = [
    { key: "all", label: t("all"), selected: when === null },
    ...EVENT_PERIODS.map((key) => ({ key, label: t(key), selected: when === key })),
  ];

  return (
    <PagedList
      list={list}
      chips={
        <Chips
          label={t("eventPeriods")}
          items={chips}
          onPress={(key) => setWhen(key === "all" ? null : (key as EventPeriod))}
        />
      }
      empty={
        when === null ? (
          <StateMessage text={t("noEvents")} />
        ) : (
          <StateMessage text={t("noEventsInPeriod")} actions={[{ label: t("showAllEvents"), onPress: () => setWhen(null) }]} />
        )
      }
      keyOf={eventKey}
      renderRow={(event: EventSummary) => (
        <EventRow event={event} onPress={() => onOpen(detailPath({ kind: "event", slug: event.slug }))} />
      )}
    />
  );
}

function NoticeList({ onOpen }: { onOpen: (path: string) => void }) {
  const t = useTranslations("Local");
  const tType = useTranslations("NoticeType");
  const [type, setType] = useState<NoticeType | null>(null);
  const load = useCallback((page: number, signal: AbortSignal) => getNotices({ type, page }, { signal }), [type]);
  const list = usePagedList(`notices|${type ?? "all"}`, load, noticeKey);

  const chips = [
    { key: "all", label: t("allTypes"), selected: type === null },
    ...NOTICE_TYPES.map((key) => ({ key, label: tType(key), selected: type === key })),
  ];

  return (
    <PagedList
      list={list}
      chips={
        <Chips
          label={t("noticeTypes")}
          items={chips}
          onPress={(key) => setType(key === "all" ? null : (key as NoticeType))}
        />
      }
      empty={
        type === null ? (
          <StateMessage text={t("noNotices")} />
        ) : (
          <StateMessage text={t("noNoticesOfType")} actions={[{ label: t("showAllTypes"), onPress: () => setType(null) }]} />
        )
      }
      keyOf={noticeKey}
      renderRow={(notice: NoticeSummary) => (
        <NoticeRow notice={notice} onPress={() => onOpen(detailPath({ kind: "notice", slug: notice.slug }))} />
      )}
    />
  );
}

/** A list under its header (chips, a count), with the states before it and the next page at its end. */
export function PagedList<T>({
  list,
  chips,
  empty,
  keyOf,
  renderRow,
}: {
  list: PagedListState<T>;
  chips?: ReactElement;
  empty: ReactElement;
  keyOf: (item: T) => string;
  renderRow: (item: T) => ReactElement;
}) {
  const t = useTranslations("Local");
  const tState = useTranslations("State");

  let content: ReactElement | undefined;
  if (list.status === "loading") {
    content = <LoadingMessage />;
  } else if (list.status === "error") {
    content = <StateMessage text={t("loadFailed")} actions={[{ label: tState("retry"), onPress: list.retry }]} />;
  } else if (list.items.length === 0) {
    content = empty;
  }

  let footer: ReactElement | undefined;
  if (list.more === "loading") {
    footer = <ActivityIndicator style={styles.footer} color={colors.muted} />;
  } else if (list.more === "error") {
    footer = (
      <View accessibilityLiveRegion="polite" style={[styles.footer, styles.footerRow]}>
        <Text style={styles.footerText}>{t("loadMoreFailed")}</Text>
        <Pressable accessibilityRole="button" onPress={list.retry} style={styles.retry}>
          <Text style={styles.retryText}>{tState("retry")}</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      data={list.items}
      keyExtractor={keyOf}
      renderItem={({ item }) => renderRow(item)}
      ListHeaderComponent={chips}
      ListEmptyComponent={content}
      ListFooterComponent={footer}
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.5}
      style={styles.list}
    />
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.paper },
  sections: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginTop: 8,
    borderWidth: 1,
    borderColor: colors.brand,
    borderRadius: 8,
    overflow: "hidden",
  },
  section: { flex: 1, minHeight: TOUCH, alignItems: "center", justifyContent: "center" },
  sectionOn: { backgroundColor: colors.brand },
  sectionText: { fontSize: 15, fontWeight: "600", color: colors.text },
  sectionTextOn: { color: colors.paper },
  list: { flex: 1 },
  footer: { padding: 16 },
  footerRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  footerText: { fontSize: 14, color: colors.muted },
  retry: { minHeight: TOUCH, justifyContent: "center" },
  retryText: { fontSize: 14, fontWeight: "600", textDecorationLine: "underline", color: colors.text },
});
