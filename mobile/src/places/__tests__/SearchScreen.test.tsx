import type { EventSummary, NoticeSummary, PlaceSummary } from "@queenstown/shared";
import { getEvents } from "@/api/events";
import { getNotices } from "@/api/notices";
import { act, fireEvent, screen } from "@testing-library/react-native";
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
  slug: "remarkables-market",
  title: "Remarkables Market",
  startsAt: "2026-12-05T09:00:00+13:00",
  endsAt: "2026-12-05T14:00:00+13:00",
  venueName: "Remarkables Park",
  imageUrl: null,
  latitude: -45.023,
  longitude: 168.747,
};

const closure: NoticeSummary = {
  slug: "beach-street-closed",
  title: "Beach Street closed",
  type: "road-closure",
  isOfficial: true,
  startsAt: "2026-12-31T07:00:00+13:00",
  endsAt: "2027-01-01T03:00:00+13:00",
};

const none = { items: [], page: 1, size: 5, total: 0 };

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
  jest.mocked(getEvents).mockResolvedValue(none);
  jest.mocked(getNotices).mockReset();
  jest.mocked(getNotices).mockResolvedValue(none);
  Object.values(handlers).forEach((handler) => handler.mockReset());
});

test("before a search there is a hint and nothing is asked for", async () => {
  await openSearch("");

  expect(screen.getByText("Search for places, events and notices by name or keyword.")).toBeOnTheScreen();
  expect(getPlaces).not.toHaveBeenCalled();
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
  const box = screen.getByLabelText("Search places, events and notices");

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
  expect(screen.getByLabelText("Search places, events and notices")).toHaveDisplayValue("coffee");
  expect(screen.getByText("1 place")).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole("link", { name: /Harbour Coffee/ }));
  expect(handlers.onOpen).toHaveBeenCalledWith(coffee);
});

test("results can be seen on the map", async () => {
  await openSearch("coffee");

  await fireEvent.press(screen.getByRole("button", { name: "Show on map" }));

  expect(handlers.onShowOnMap).toHaveBeenCalledWith("coffee");
});

test("no match says so and leads to Explore", async () => {
  jest.mocked(getPlaces).mockResolvedValue({ items: [], page: 1, size: 20, total: 0 });
  await openSearch("sushi");

  expect(screen.getByText("Nothing matches “sushi”.")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Go to Explore" }));
  expect(handlers.onExplore).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole("button", { name: "Show on map" })).toBeNull();
});

test("the clear button empties the box", async () => {
  await openSearch("coffee");

  await fireEvent.press(screen.getByRole("button", { name: "Clear search" }));

  expect(screen.getByLabelText("Search places, events and notices")).toHaveDisplayValue("");
});

test("the events and notices that match come first, each opening its own screen", async () => {
  jest.mocked(getEvents).mockResolvedValue({ items: [market], page: 1, size: 5, total: 1 });
  jest.mocked(getNotices).mockResolvedValue({ items: [closure], page: 1, size: 5, total: 1 });
  await openSearch("market");

  expect(getEvents).toHaveBeenCalledWith({ q: "market", size: 5 }, { signal: expect.any(AbortSignal) });
  expect(getNotices).toHaveBeenCalledWith({ q: "market", size: 5 }, { signal: expect.any(AbortSignal) });
  expect(screen.getAllByRole("header").map((header) => header.props.children)).toEqual([
    "Events",
    "Notices",
    "Places",
  ]);

  await fireEvent.press(screen.getByRole("link", { name: /Remarkables Market/ }));
  expect(handlers.onOpenPath).toHaveBeenCalledWith("/events/remarkables-market");
  await fireEvent.press(screen.getByRole("link", { name: /Beach Street closed/ }));
  expect(handlers.onOpenPath).toHaveBeenCalledWith("/notices/beach-street-closed");
  expect(screen.getByText("1 place")).toBeOnTheScreen();
});

test("with events but no places it says only that no places match", async () => {
  jest.mocked(getPlaces).mockResolvedValue({ items: [], page: 1, size: 20, total: 0 });
  jest.mocked(getEvents).mockResolvedValue({ items: [market], page: 1, size: 5, total: 8 });
  await openSearch("market");

  expect(screen.getByText("Showing 1 of 8.")).toBeOnTheScreen();
  expect(screen.getByText("No places match “market”.")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Go to Explore" })).toBeNull();
});

test("when the events and notices cannot be loaded the places are still there", async () => {
  jest.mocked(getEvents).mockRejectedValue(new Error("offline"));
  await openSearch("coffee");

  expect(screen.getByRole("link", { name: /Harbour Coffee/ })).toBeOnTheScreen();
  expect(screen.queryByRole("header", { name: "Places" })).toBeNull();
});
