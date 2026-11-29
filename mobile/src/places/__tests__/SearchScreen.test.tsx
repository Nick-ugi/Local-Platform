import type { EventSummary, NoticeSummary, PlaceSummary } from "@queenstown/shared";
import { act, fireEvent, screen } from "@testing-library/react-native";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { getPlaces } from "@/api/places";
import { locate } from "@/geo/location";
import { renderScreen } from "@/test/render";
import { clearRecentPlaces, loadRecentPlaces, rememberPlace } from "../recentPlaces";
import { SearchScreen } from "../SearchScreen";

jest.mock("@/api/places", () => ({ getPlaces: jest.fn() }));
jest.mock("@/api/events", () => ({ getEvents: jest.fn() }));
jest.mock("@/api/notices", () => ({ getNotices: jest.fn() }));
jest.mock("@/geo/location", () => ({ locate: jest.fn() }));

const coffee: PlaceSummary = {
  slug: "harbour-coffee",
  name: "Harbour Coffee",
  category: "cafe",
  subtype: null,
  address: "5 Marine Parade",
  imageUrl: null,
  latitude: -45.0335,
  longitude: 168.659,
  distanceM: null,
  openingHours: null,
};

const market: EventSummary = {
  slug: "night-market",
  title: "Lakefront Night Market",
  startsAt: "2026-10-09T17:00:00+13:00",
  endsAt: "2026-10-09T21:00:00+13:00",
  venueName: "Earnslaw Park",
  imageUrl: null,
  latitude: -45.0331,
  longitude: 168.6597,
};

const works: NoticeSummary = {
  slug: "shotover-street-works",
  title: "Shotover Street road works",
  type: "road-work",
  isOfficial: true,
  startsAt: "2026-10-06T07:00:00+13:00",
  endsAt: "2026-10-20T18:00:00+13:00",
};

function page<T>(items: T[], total = items.length) {
  return { items, page: 1, size: 20, total };
}

const handlers = {
  onSubmit: jest.fn(),
  onOpen: jest.fn(),
  onOpenPath: jest.fn(),
  onExplore: jest.fn(),
  onShowOnMap: jest.fn(),
};

async function openSearch(q: string) {
  await renderScreen(<SearchScreen q={q} {...handlers} />);
  await act(async () => {});
}

beforeEach(async () => {
  await clearRecentPlaces();
  jest.mocked(locate).mockResolvedValue({ status: "denied" });
  jest.mocked(getPlaces).mockReset();
  jest.mocked(getPlaces).mockResolvedValue({ items: [coffee], page: 1, size: 20, total: 1 });
  jest.mocked(getEvents).mockReset();
  jest.mocked(getEvents).mockResolvedValue(page<EventSummary>([]));
  jest.mocked(getNotices).mockReset();
  jest.mocked(getNotices).mockResolvedValue(page<NoticeSummary>([]));
  Object.values(handlers).forEach((handler) => handler.mockReset());
});

test("before a search there is a hint and nothing is asked for", async () => {
  await openSearch("");

  expect(screen.getByText("Search for a place, event or notice by name or keyword.")).toBeOnTheScreen();
  expect(getPlaces).not.toHaveBeenCalled();
  expect(getEvents).not.toHaveBeenCalled();
});

test("before a search the places seen lately are there to open again, and Clear forgets them", async () => {
  await rememberPlace({ slug: "lakeside-kitchen", name: "Lakeside Kitchen", category: "food", subtype: null });
  await rememberPlace({ slug: "harbour-coffee", name: "Harbour Coffee", category: "cafe", subtype: null });
  await openSearch("");

  expect(screen.getByRole("header", { name: "Recently viewed" })).toBeOnTheScreen();
  // Latest first.
  expect(screen.getAllByText(/Harbour Coffee|Lakeside Kitchen/).map((text) => text.props.children)).toEqual([
    "Harbour Coffee",
    "Lakeside Kitchen",
  ]);
  await fireEvent.press(screen.getByRole("link", { name: /Harbour Coffee/ }));
  expect(handlers.onOpen).toHaveBeenCalledWith(expect.objectContaining({ slug: "harbour-coffee" }));

  await act(async () => fireEvent.press(screen.getByRole("button", { name: "Clear" })));
  expect(screen.queryByText("Recently viewed")).toBeNull();
  expect(await loadRecentPlaces()).toEqual([]);
});

test("back on Search after opening a place, that place is first in Recently viewed", async () => {
  await rememberPlace({ slug: "lakeside-kitchen", name: "Lakeside Kitchen", category: "food", subtype: null });
  await rememberPlace({ slug: "harbour-coffee", name: "Harbour Coffee", category: "cafe", subtype: null });
  const view = await renderScreen(<SearchScreen q="" {...handlers} recentKey={1} />);
  await act(async () => {});

  // The visitor opens Lakeside Kitchen from here (the place screen remembers it) and comes back.
  await rememberPlace({ slug: "lakeside-kitchen", name: "Lakeside Kitchen", category: "food", subtype: null });
  await view.rerender(<SearchScreen q="" {...handlers} recentKey={2} />);
  await act(async () => {});

  expect(screen.getAllByText(/Harbour Coffee|Lakeside Kitchen/).map((text) => text.props.children)).toEqual([
    "Lakeside Kitchen",
    "Harbour Coffee",
  ]);
});

test("without places seen lately there is only the hint", async () => {
  await openSearch("");

  expect(screen.queryByText("Recently viewed")).toBeNull();
});

test("submitting sends the tidied words; blank words stay on the screen", async () => {
  await openSearch("");
  const box = screen.getByLabelText("Search places");

  await fireEvent.changeText(box, "   ");
  await fireEvent(box, "submitEditing");
  expect(handlers.onSubmit).not.toHaveBeenCalled();

  await fireEvent.changeText(box, "  wood   fired ");
  await fireEvent(box, "submitEditing");
  expect(handlers.onSubmit).toHaveBeenCalledWith("wood fired");
});

test("the results say how many there are and open the place", async () => {
  await openSearch("coffee");

  expect(getPlaces).toHaveBeenCalledWith(
    { category: null, q: "coffee", position: null },
    { signal: expect.any(AbortSignal) },
  );
  expect(screen.getByLabelText("Search places")).toHaveDisplayValue("coffee");
  expect(screen.getByText("1 result")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("link", { name: /Harbour Coffee/ }));
  expect(handlers.onOpen).toHaveBeenCalledWith(coffee);
});

test("results can be seen on the map", async () => {
  await openSearch("coffee");

  await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));

  expect(handlers.onShowOnMap).toHaveBeenCalledWith("coffee");
});

test("no match anywhere says so and leads to Explore", async () => {
  jest.mocked(getPlaces).mockResolvedValue({ items: [], page: 1, size: 20, total: 0 });
  await openSearch("sushi");

  expect(screen.getByText("Nothing matches “sushi”.")).toBeOnTheScreen();
  expect(screen.queryByRole("tab")).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Go to Explore" }));
  expect(handlers.onExplore).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Show on map" })).toBeNull();
});

test("the clear button empties the box", async () => {
  await openSearch("coffee");

  await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));

  expect(screen.getByLabelText("Search places")).toHaveDisplayValue("");
});

test("the tabs count places, events and notices with the same words", async () => {
  jest.mocked(getEvents).mockResolvedValue(page([market]));
  await openSearch("coffee");

  expect(getPlaces).toHaveBeenCalledWith({ category: null, q: "coffee", size: 1 }, { signal: expect.any(AbortSignal) });
  expect(getEvents).toHaveBeenCalledWith({ q: "coffee" }, { signal: expect.any(AbortSignal) });
  expect(getNotices).toHaveBeenCalledWith({ q: "coffee" }, { signal: expect.any(AbortSignal) });
  expect(screen.getByRole("tab", { name: "Places (1)" })).toBeSelected();
  expect(screen.getByRole("tab", { name: "Events (1)" })).toBeOnTheScreen();
  expect(screen.getByRole("tab", { name: "Notices (0)" })).toBeOnTheScreen();
});

test("opens on events when only events match, and opens the event", async () => {
  jest.mocked(getPlaces).mockResolvedValue({ items: [], page: 1, size: 20, total: 0 });
  jest.mocked(getEvents).mockResolvedValue(page([market]));
  await openSearch("market");

  expect(screen.getByRole("tab", { name: "Events (1)" })).toBeSelected();
  expect(screen.queryByRole("button", { name: "Show on map" })).toBeNull();
  await fireEvent.press(screen.getByText("Lakefront Night Market"));
  expect(handlers.onOpenPath).toHaveBeenCalledWith("/events/night-market");
});

test("a picked tab shows its notices, and an empty one says so", async () => {
  jest.mocked(getNotices).mockResolvedValue(page([works]));
  await openSearch("shotover");

  await fireEvent.press(screen.getByRole("tab", { name: "Notices (1)" }));
  await act(async () => {});
  expect(screen.getByRole("tab", { name: "Notices (1)" })).toBeSelected();
  await fireEvent.press(screen.getByText("Shotover Street road works"));
  expect(handlers.onOpenPath).toHaveBeenCalledWith("/notices/shotover-street-works");

  await fireEvent.press(screen.getByRole("tab", { name: "Events (0)" }));
  await act(async () => {});
  expect(screen.getByText("No current or upcoming events match “shotover”.")).toBeOnTheScreen();
});

test("when the numbers fail the tabs still work, without them", async () => {
  jest.mocked(getNotices).mockRejectedValue(new Error("offline"));
  await openSearch("coffee");

  expect(screen.getByRole("tab", { name: "Places" })).toBeSelected();
  expect(screen.getByText("1 result")).toBeOnTheScreen();
});
