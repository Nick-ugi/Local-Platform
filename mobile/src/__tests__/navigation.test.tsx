import { act, fireEvent, renderRouter, screen, waitFor, within } from "expo-router/testing-library";
import * as SecureStore from "expo-secure-store";
import { Linking, StatusBar } from "react-native";
import { getPlace } from "@/api/places";
import RootLayout from "@/app/_layout";
import TabsLayout from "@/app/(tabs)/_layout";
import ExploreTab from "@/app/(tabs)/explore";
import MapTab from "@/app/(tabs)/index";
import LocalTab from "@/app/(tabs)/local";
import MoreTab from "@/app/(tabs)/more";
import AboutScreen from "@/app/about";
import DeleteAccountRoute from "@/app/delete-account";
import EventRoute from "@/app/events/[slug]";
import FavoritesRoute from "@/app/favorites";
import LoginRoute from "@/app/login";
import SignupRoute from "@/app/signup";
import NoticeRoute from "@/app/notices/[slug]";
import PlaceRoute from "@/app/places/[slug]";
import SearchRoute from "@/app/search";
import { resetForTests } from "@/auth/session";
import { clearRecentPlaces, loadRecentPlaces } from "@/places/recentPlaces";

// The Map tab asks for the position when it opens. Here that question is never answered, so the
// map's state does not change under the navigation being tested.
jest.mock("@/geo/location", () => ({ locate: () => new Promise(() => {}) }));

// Local lists no events and no notices, and none match a search.
jest.mock("@/api/events", () => ({
  getEvent: jest.fn(async () => null),
  getEvents: jest.fn(async () => ({ items: [], page: 1, size: 20, total: 0 })),
}));
jest.mock("@/api/notices", () => ({
  getNotice: jest.fn(async () => null),
  getNotices: jest.fn(async () => ({ items: [], page: 1, size: 20, total: 0 })),
}));

// Explore and Search list one place, which is the only one there is.
jest.mock("@/api/places", () => ({
  getPlace: jest.fn(async (slug: string) =>
    slug === "harbour-coffee"
      ? {
          slug: "harbour-coffee",
          name: "Harbour Coffee",
          category: "cafe",
          subtype: null,
          address: "5 Marine Parade",
          imageUrl: null,
          latitude: -45.0335,
          longitude: 168.659,
          description: null,
          openingHours: null,
          phone: null,
          website: null,
          source: "Harbour Coffee website",
          sourceUrl: "https://harbourcoffee.example",
          updatedAt: "2026-10-01T12:30:00Z",
        }
      : null,
  ),
  getPlaces: jest.fn(async () => ({
    items: [
      {
        slug: "harbour-coffee",
        name: "Harbour Coffee",
        category: "cafe",
        subtype: null,
        address: "5 Marine Parade",
        imageUrl: null,
        latitude: -45.0335,
        longitude: 168.659,
        distanceM: null,
      },
    ],
    page: 1,
    size: 20,
    total: 1,
  })),
}));

const routes = {
  _layout: RootLayout,
  "(tabs)/_layout": TabsLayout,
  "(tabs)/index": MapTab,
  "(tabs)/explore": ExploreTab,
  "(tabs)/local": LocalTab,
  "(tabs)/more": MoreTab,
  about: AboutScreen,
  "delete-account": DeleteAccountRoute,
  search: SearchRoute,
  "places/[slug]": PlaceRoute,
  "events/[slug]": EventRoute,
  "notices/[slug]": NoticeRoute,
  login: LoginRoute,
  signup: SignupRoute,
  favorites: FavoritesRoute,
};

// Each test starts with no places seen lately; Search shows them before a search.
beforeEach(async () => {
  await clearRecentPlaces();
});

/** The tab bar's buttons. React Navigation labels each one like "Map, tab, 1 of 4". */
function tabs() {
  return screen.getAllByRole("button", { name: /, tab, \d of \d$/ });
}

function tab(name: string) {
  return screen.getByRole("button", { name: new RegExp(`^${name}, tab,`) });
}

test("opens on the Map tab with Map, Explore, Local and More in order", async () => {
  await renderRouter(routes, { initialUrl: "/" });
  // The app looks for a stored session as it starts.
  await act(async () => {});

  expect(screen).toHavePathname("/");
  expect(tabs().map((button) => button.props.accessibilityLabel)).toEqual([
    "Map, tab, 1 of 4",
    "Explore, tab, 2 of 4",
    "Local, tab, 3 of 4",
    "More, tab, 4 of 4",
  ]);
  expect(tab("Map")).toBeSelected();
  // Each tab has its icon, filled for the tab that is open.
  for (const icon of ["icon-map", "icon-list-outline", "icon-calendar-outline", "icon-ellipsis-horizontal-outline"]) {
    expect(screen.getByTestId(icon)).toBeTruthy();
  }

  await fireEvent.press(tab("Explore"));
  expect(screen.getByTestId("icon-map-outline")).toBeTruthy();
  expect(screen.getByTestId("icon-list")).toBeTruthy();
});

test("the status bar's clock and icons are dark, as the app stays light on a phone in dark mode too", async () => {
  // A StatusBar puts its style on React Native's stack of them when it mounts.
  const pushStackEntry = jest.spyOn(StatusBar, "pushStackEntry");
  try {
    await renderRouter(routes, { initialUrl: "/" });
    await act(async () => {});

    expect(pushStackEntry).toHaveBeenCalledWith(expect.objectContaining({ barStyle: "dark-content" }));
  } finally {
    pushStackEntry.mockRestore();
  }
});

test("the tabs lead to Explore, Local and More", async () => {
  await renderRouter(routes, { initialUrl: "/" });

  await fireEvent.press(tab("Explore"));
  expect(screen).toHavePathname("/explore");
  expect(await screen.findByText("Harbour Coffee")).toBeOnTheScreen();
  expect(screen.getByText("Nearest first")).toBeOnTheScreen();

  await fireEvent.press(tab("Local"));
  expect(screen).toHavePathname("/local");
  expect(await screen.findByText("There are no current notices.")).toBeOnTheScreen();

  await fireEvent.press(tab("More"));
  expect(screen).toHavePathname("/more");
  expect(within(screen.getByRole("link", { name: /About/ })).getByText("About")).toBeOnTheScreen();
});

test("More leads to About", async () => {
  await renderRouter(routes, { initialUrl: "/more" });
  await act(async () => {});

  await fireEvent.press(screen.getByRole("link", { name: /About/ }));

  expect(screen).toHavePathname("/about");
  expect(screen.getByText("About Queenstown Local")).toBeOnTheScreen();
  expect(screen.getByText("Where the information comes from")).toBeOnTheScreen();
});

test("More lists About, Log in, Favorites, then Privacy Policy and Terms of Use, which open the web pages", async () => {
  process.env.EXPO_PUBLIC_SITE_URL = "https://queenstown.example";
  const openURL = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  try {
    await renderRouter(routes, { initialUrl: "/more" });
    await act(async () => {});

    const links = screen.getAllByRole("link");
    const order = ["About", "Log in", "Favorites", "Privacy Policy", "Terms of Use"].map((name) =>
      links.indexOf(screen.getByRole("link", { name: new RegExp(`^${name}`) })),
    );
    expect(order).toEqual([0, 1, 2, 3, 4]);
    expect(screen.queryByRole("link", { name: /Delete account/ })).toBeNull();

    await act(async () => fireEvent.press(screen.getByRole("link", { name: /^Privacy Policy/ })));
    expect(openURL).toHaveBeenLastCalledWith("https://queenstown.example/privacy");
    await act(async () => fireEvent.press(screen.getByRole("link", { name: /^Terms of Use/ })));
    expect(openURL).toHaveBeenLastCalledWith("https://queenstown.example/terms");
    // Both stay in More: the pages open in the browser.
    expect(screen).toHavePathname("/more");
  } finally {
    openURL.mockRestore();
    delete process.env.EXPO_PUBLIC_SITE_URL;
  }
});

test("a place's screen is remembered among the places seen lately", async () => {
  const setItem = jest.mocked(SecureStore.setItemAsync);
  setItem.mockClear();
  await renderRouter(routes, { initialUrl: "/places/harbour-coffee" });

  expect(await screen.findByRole("header", { name: "Harbour Coffee" })).toBeOnTheScreen();
  // The list is saved a moment after the screen shows. waitFor gets a check that answers at once:
  // under renderRouter's fake timers, one that awaits could let waitFor finish while the timers it
  // was running are still going, and they would run into the next test.
  await waitFor(() => expect(setItem).toHaveBeenCalledWith("recentPlaces", expect.any(String)));
  expect(await loadRecentPlaces()).toEqual([
    { slug: "harbour-coffee", name: "Harbour Coffee", category: "cafe", subtype: null },
  ]);
});

test("signed in, More leads to Delete account", async () => {
  await SecureStore.setItemAsync("auth.refreshToken", "r0");
  const fetchMock = jest.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ accessToken: "a", refreshToken: "r", expiresIn: 900, user: { email: "kiri@example.com", role: "user" } }),
    text: async () => "",
  }));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  try {
    await renderRouter(routes, { initialUrl: "/more" });
    expect(await screen.findByText("Signed in as kiri@example.com")).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole("link", { name: /Delete account/ }));

    expect(screen).toHavePathname("/delete-account");
    expect(await screen.findByText(/This deletes your account \(kiri@example\.com\)/)).toBeOnTheScreen();
  } finally {
    await SecureStore.deleteItemAsync("auth.refreshToken");
    resetForTests();
  }
});

test("the search box on the Map leads to Search, and a search names its words", async () => {
  await renderRouter(routes, { initialUrl: "/" });

  await fireEvent.press(screen.getByRole("search", { name: "Search places, events and notices" }));
  expect(screen).toHavePathname("/search");

  await fireEvent.changeText(screen.getByLabelText("Search places, events and notices"), "  harbour   coffee ");
  await fireEvent(screen.getByLabelText("Search places, events and notices"), "submitEditing");

  expect(screen).toHavePathname("/search");
  expect(screen).toHaveSearchParams({ q: "harbour coffee" });
  expect(await screen.findByText("1 place")).toBeOnTheScreen();
});

test("Explore's search box leads to Search too", async () => {
  await renderRouter(routes, { initialUrl: "/explore" });
  await screen.findByText("Harbour Coffee");

  await fireEvent.press(screen.getByRole("search", { name: "Search places, events and notices" }));

  expect(screen).toHavePathname("/search");
  expect(screen.getByText("Search for places, events and notices by name or keyword.")).toBeOnTheScreen();
});

test("a place in Explore opens its detail, and View on map goes back to the Map with it", async () => {
  await renderRouter(routes, { initialUrl: "/explore" });

  await fireEvent.press(await screen.findByRole("link", { name: /Harbour Coffee/ }));
  expect(screen).toHavePathname("/places/harbour-coffee");
  expect(await screen.findByRole("header", { name: "Harbour Coffee" })).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("link", { name: "View on map" }));
  expect(screen).toHavePathname("/");
  expect(tab("Map")).toBeSelected();
  // The Map looks the place up (its markers are not loaded here), then forgets the request.
  await waitFor(() => expect(getPlace).toHaveBeenLastCalledWith("harbour-coffee"));
  await waitFor(() => expect(screen).toHaveSearchParams({}));
});

test("a place that does not exist says so and leads to Explore", async () => {
  await renderRouter(routes, { initialUrl: "/places/no-such-place" });

  expect(await screen.findByText("Page not found")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Go to Explore" }));

  expect(screen).toHavePathname("/explore");
  expect(await screen.findByText("Harbour Coffee")).toBeOnTheScreen();
});
