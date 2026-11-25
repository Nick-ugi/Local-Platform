import { MAX_QUERY_LENGTH, normalizeQuery } from "@queenstown/shared";
import { useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, type TextInputInstance, View } from "react-native";
import { useTranslations } from "use-intl";
import { StateMessage } from "@/ui/StateMessage";
import { Icon } from "@/ui/Icon";
import { colors, TOUCH } from "@/ui/theme";
import { PlaceList } from "./PlaceList";
import { RecentlyViewed } from "./RecentlyViewed";
import { matchCount, SearchMatches, useSearchMatches } from "./SearchMatches";

type Props = {
  /** The search words the route names, already normalised, or "" before a search. */
  q: string;
  /** Called with new search words, normalised and not empty. */
  onSubmit: (q: string) => void;
  /** Opens a place: a result, or one seen lately. */
  onOpen: (place: { slug: string }) => void;
  /** Opens an event or a notice that matches, by its path. */
  onOpenPath: (path: string) => void;
  onExplore: () => void;
  /** Shows the results on the map (SEARCH-03). */
  onShowOnMap: (q: string) => void;
  /** Changes each time the screen comes back into view, so "Recently viewed" is read again. */
  recentKey?: number;
};

/**
 * Search (SEARCH-01 ~ SEARCH-02, wireframe m-search): a box to type in at the top, then the events
 * and notices that match, how many places match, "Show on map" (SEARCH-03) and the places, nearest
 * first. When nothing matches it says so and points to Explore. Before a search it shows the places
 * seen lately.
 */
export function SearchScreen({ q, onSubmit, onOpen, onOpenPath, onExplore, onShowOnMap, recentKey }: Props) {
  const t = useTranslations("Search");
  const tState = useTranslations("State");
  const [value, setValue] = useState(q);
  const input = useRef<TextInputInstance>(null);
  const matches = useSearchMatches(q);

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
        <PlaceList
          query={{ category: null, q }}
          header={<SearchMatches matches={matches} onOpen={onOpenPath} />}
          countText={(count) => t("count", { count })}
          countAction={
            <Pressable accessibilityRole="button" onPress={() => onShowOnMap(q)} style={styles.showOnMap}>
              <Text style={styles.showOnMapText}>{t("showOnMap")}</Text>
            </Pressable>
          }
          empty={
            matchCount(matches) > 0 ? (
              <StateMessage text={t("empty", { q })} />
            ) : (
              <StateMessage
                text={t("nothing", { q })}
                actions={[{ label: tState("goToExplore"), onPress: onExplore }]}
              />
            )
          }
          onOpen={onOpen}
        />
      )}
    </View>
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
  showOnMap: { minHeight: TOUCH, justifyContent: "center", paddingHorizontal: 8, paddingTop: 8 },
  showOnMapText: { fontSize: 14, fontWeight: "600", color: colors.text, textDecorationLine: "underline" },
});
