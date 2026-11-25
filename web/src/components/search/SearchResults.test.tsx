import { screen } from "@testing-library/react";
import { expect, test } from "vitest";
import type { ListQuery } from "@/lib/places/listUrl";
import type { EventSummary, NoticeSummary, Page } from "@queenstown/shared";
import { pageOf, placeSummary } from "@/test/places";
import { renderWithMessages } from "@/test/render";
import { SearchResults } from "./SearchResults";

const pizza: ListQuery = { category: null, q: "pizza", page: 1 };

const places = [
  placeSummary({ slug: "wakatipu-pizza", name: "Wakatipu Pizza Co." }),
  placeSummary({ slug: "lakeside-kitchen", name: "Lakeside Kitchen" }),
  placeSummary({ slug: "frankton-slice-bar", name: "Frankton Slice Bar" }),
];

test("counts the results", () => {
  renderWithMessages(<SearchResults query={pizza} result={pageOf(places)} />);

  expect(screen.getByText("3 places")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Wakatipu Pizza Co\./ })).toHaveAttribute("href", "/places/wakatipu-pizza");
});

test("counts a single result as one", () => {
  renderWithMessages(<SearchResults query={pizza} result={pageOf(places.slice(0, 1))} />);

  expect(screen.getByText("1 place")).toBeInTheDocument();
});

test("counts the whole list, not the page", () => {
  renderWithMessages(<SearchResults query={pizza} result={pageOf(places, { total: 45 })} />);

  expect(screen.getByText("45 places")).toBeInTheDocument();
});

test("says so when nothing matches", () => {
  renderWithMessages(<SearchResults query={{ ...pizza, q: "pizza" }} result={pageOf([])} />);

  expect(screen.getByText("Nothing matches “pizza”.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to Explore" })).toHaveAttribute("href", "/explore");
  expect(screen.queryByText(/places/)).toBeNull();
});

test("pages keep the keyword", () => {
  renderWithMessages(<SearchResults query={pizza} result={pageOf(places, { total: 45 })} />);

  expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/search?q=pizza&page=2");
});

test("pages keep a keyword that needs escaping", () => {
  renderWithMessages(
    <SearchResults
      query={{ category: null, q: "fish & chips", page: 2 }}
      result={pageOf(places, { page: 2, total: 45 })}
    />,
  );

  expect(screen.getByRole("link", { name: "Previous" })).toHaveAttribute("href", "/search?q=fish+%26+chips");
  expect(screen.getByRole("link", { name: "Next" })).toHaveAttribute("href", "/search?q=fish+%26+chips&page=3");
});

test("offers the results on the map, keeping the keyword", () => {
  renderWithMessages(
    <SearchResults query={{ category: null, q: "fish & chips", page: 1 }} result={pageOf(places)} />,
  );

  expect(screen.getByRole("link", { name: "Show on map" })).toHaveAttribute("href", "/?q=fish+%26+chips");
});

test("has nothing to show on the map when nothing matches", () => {
  renderWithMessages(<SearchResults query={pizza} result={pageOf([])} />);

  expect(screen.queryByRole("link", { name: "Show on map" })).toBeNull();
});

function pageOfAny<T>(items: T[], total = items.length): Page<T> {
  return { items, page: 1, size: 5, total };
}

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

const market1: ListQuery = { category: null, q: "market", page: 1 };

test("shows the events and notices that match above the places", () => {
  renderWithMessages(
    <SearchResults
      query={market1}
      result={pageOf(places.slice(0, 1))}
      matches={{ events: pageOfAny([market]), notices: pageOfAny([closure]) }}
    />,
  );

  const headings = screen.getAllByRole("heading").map((heading) => heading.textContent);
  expect(headings.filter((text) => ["Events", "Notices", "Places"].includes(text ?? ""))).toEqual([
    "Events",
    "Notices",
    "Places",
  ]);
  // Events and notices are headed by their section.
  expect(screen.getByRole("heading", { level: 3, name: "Remarkables Market" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Remarkables Market/ })).toHaveAttribute(
    "href",
    "/events/remarkables-market",
  );
  expect(screen.getByRole("link", { name: /Beach Street closed/ })).toHaveAttribute(
    "href",
    "/notices/beach-street-closed",
  );
  expect(screen.getByText("1 place")).toBeInTheDocument();
});

test("says how many more events match than are shown", () => {
  renderWithMessages(
    <SearchResults
      query={market1}
      result={pageOf(places)}
      matches={{ events: pageOfAny([market], 8), notices: pageOfAny([]) }}
    />,
  );

  expect(screen.getByText("Showing 1 of 8.")).toBeInTheDocument();
  expect(screen.queryByRole("heading", { name: "Notices" })).toBeNull();
});

test("with events but no places it says only that no places match", () => {
  renderWithMessages(
    <SearchResults
      query={market1}
      result={pageOf([])}
      matches={{ events: pageOfAny([market]), notices: pageOfAny([]) }}
    />,
  );

  expect(screen.getByRole("link", { name: /Remarkables Market/ })).toBeInTheDocument();
  expect(screen.getByText("No places match “market”.")).toBeInTheDocument();
  expect(screen.queryByText("Nothing matches “market”.")).toBeNull();
  expect(screen.queryByRole("link", { name: "Show on map" })).toBeNull();
});

test("without matches the places have no heading of their own", () => {
  renderWithMessages(
    <SearchResults query={pizza} result={pageOf(places)} matches={{ events: pageOfAny([]), notices: pageOfAny([]) }} />,
  );

  expect(screen.queryByRole("heading", { name: "Places" })).toBeNull();
});
