import type { EventSummary, NoticeSummary, Page, SearchTotals } from "@queenstown/shared";
import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { SearchTab } from "@/lib/search/loadSearch";
import { pageOf, placeSummary } from "@/test/places";
import { renderWithMessages } from "@/test/render";
import { SearchResults } from "./SearchResults";

const places = [
  placeSummary({ slug: "wakatipu-pizza", name: "Wakatipu Pizza Co." }),
  placeSummary({ slug: "lakeside-kitchen", name: "Lakeside Kitchen" }),
  placeSummary({ slug: "frankton-slice-bar", name: "Frankton Slice Bar" }),
];

const market: EventSummary = {
  slug: "lakefront-night-market",
  title: "Lakefront Night Market",
  startsAt: "2026-10-09T17:00:00+13:00",
  endsAt: "2026-10-09T21:00:00+13:00",
  venueName: "Earnslaw Park",
  imageUrl: null,
  latitude: -45.0331,
  longitude: 168.6597,
};

const works: NoticeSummary = {
  slug: "shotover-street-road-works",
  title: "Shotover Street road works",
  type: "road-work",
  isOfficial: true,
  startsAt: "2026-10-06T07:00:00+13:00",
  endsAt: "2026-10-20T18:00:00+13:00",
};

function page<T>(items: T[], total = items.length, at = 1): Page<T> {
  return { items, page: at, size: 20, total };
}

function show(q: string, tab: SearchTab, totals: Partial<SearchTotals> = {}, at = 1) {
  const all: SearchTotals = { place: 0, event: 0, notice: 0, [tab.type]: tab.result.total, ...totals };
  renderWithMessages(<SearchResults q={q} page={at} totals={all} tab={tab} />);
}

test("counts the results of the open tab", () => {
  show("pizza", { type: "place", result: pageOf(places) });

  expect(screen.getByText("3 results")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Wakatipu Pizza Co\./ })).toHaveAttribute("href", "/places/wakatipu-pizza");
});

test("counts a single result as one", () => {
  show("pizza", { type: "place", result: pageOf(places.slice(0, 1)) });

  expect(screen.getByText("1 result")).toBeInTheDocument();
});

test("counts the whole list, not the page", () => {
  show("pizza", { type: "place", result: pageOf(places, { total: 45 }) });

  expect(screen.getByText("45 results")).toBeInTheDocument();
});

test("has a tab for each kind with how many it found, the open one current", () => {
  show("market", { type: "event", result: page([market]) }, { place: 2, notice: 0 });

  const tabs = screen.getByRole("navigation", { name: "Results" });
  expect(tabs).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Places (2)" })).toHaveAttribute("href", "/search?q=market&type=place");
  expect(screen.getByRole("link", { name: "Events (1)" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Notices (0)" })).toHaveAttribute("href", "/search?q=market&type=notice");
});

test("lists the events of the events tab, without the map link", () => {
  show("market", { type: "event", result: page([market]) });

  expect(screen.getByRole("link", { name: /Lakefront Night Market/ })).toHaveAttribute(
    "href",
    "/events/lakefront-night-market",
  );
  expect(screen.queryByRole("link", { name: "Show on map" })).toBeNull();
});

test("lists the notices of the notices tab", () => {
  show("shotover", { type: "notice", result: page([works]) });

  expect(screen.getByRole("link", { name: /Shotover Street road works/ })).toHaveAttribute(
    "href",
    "/notices/shotover-street-road-works",
  );
});

test("an empty tab says so while the others have results", () => {
  show("pizza", { type: "notice", result: page<NoticeSummary>([]) }, { place: 3 });

  expect(screen.getByText("No current notices match “pizza”.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Places (3)" })).toBeInTheDocument();
});

test("says so when nothing matches anywhere", () => {
  show("pizza", { type: "place", result: pageOf([]) });

  expect(screen.getByText("Nothing matches “pizza”.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to Explore" })).toHaveAttribute("href", "/explore");
  expect(screen.queryByText(/result/)).toBeNull();
  expect(screen.queryByRole("navigation", { name: "Results" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Show on map" })).toBeNull();
});

test("pages keep the keyword and the tab", () => {
  show("pizza", { type: "place", result: pageOf(places, { total: 45 }) });

  expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/search?q=pizza&type=place&page=2");
});

test("pages keep a keyword that needs escaping", () => {
  show("fish & chips", { type: "event", result: page([market], 45, 2) }, {}, 2);

  expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/search?q=fish+%26+chips&type=event");
  expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute(
    "href",
    "/search?q=fish+%26+chips&type=event&page=3",
  );
});

test("offers the places on the map, keeping the keyword", () => {
  show("fish & chips", { type: "place", result: pageOf(places) });

  expect(screen.getByRole("link", { name: "Show on map" })).toHaveAttribute("href", "/?q=fish+%26+chips");
});
