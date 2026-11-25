import { normalizeQuery } from "@queenstown/shared";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { SearchScreen } from "@/places/SearchScreen";

/** Search, on top of the tab it was opened from. The words are in the route as ?q=. */
export default function SearchRoute() {
  const { q } = useLocalSearchParams<{ q?: string }>();
  const router = useRouter();
  const words = normalizeQuery(q);
  // Back from a place opened here, "Recently viewed" has that place first.
  const [recentKey, setRecentKey] = useState(0);
  useFocusEffect(useCallback(() => setRecentKey((n) => n + 1), []));

  return (
    // A new search starts the screen over from its words.
    <SearchScreen
      key={words}
      q={words}
      onSubmit={(next) => router.setParams({ q: next })}
      onOpen={(place) => router.push(`/places/${encodeURIComponent(place.slug)}`)}
      onOpenPath={(path) => router.push(path)}
      onExplore={() => router.navigate("/explore")}
      // A new "at" each time, so showing the same words again fits the map to them again.
      onShowOnMap={(shown) => router.navigate({ pathname: "/", params: { q: shown, at: String(Date.now()) } })}
      recentKey={recentKey}
    />
  );
}
