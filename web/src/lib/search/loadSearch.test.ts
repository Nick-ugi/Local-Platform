import type { EventSummary, NoticeSummary, Page } from "@queenstown/shared";
import { beforeEach, expect, test, vi } from "vitest";
import { getEvents } from "@/lib/api/events";
import { getNotices } from "@/lib/api/notices";
import { getPlaces } from "@/lib/api/places";
import { pageOf, placeSummary } from "@/test/places";
import { loadSearch } from "./loadSearch";

vi.mock("@/lib/api/places", () => ({ getPlaces: vi.fn() }));
vi.mock("@/lib/api/events", () => ({ getEvents: vi.fn() }));
vi.mock("@/lib/api/notices", () => ({ getNotices: vi.fn() }));

const placesMock = vi.mocked(getPlaces);
const eventsMock = vi.mocked(getEvents);
const noticesMock = vi.mocked(getNotices);

function empty<T>(at = 1): Page<T> {
  return { items: [], page: at, size: 20, total: 0 };
}

const market = { slug: "night-market" } as EventSummary;

beforeEach(() => {
  placesMock.mockReset().mockResolvedValue(pageOf([]));
  eventsMock.mockReset().mockResolvedValue(empty<EventSummary>());
  noticesMock.mockReset().mockResolvedValue(empty<NoticeSummary>());
});

test("asks for places, events and notices with the same words", async () => {
  placesMock.mockResolvedValue(pageOf([placeSummary()], { total: 4 }));
  eventsMock.mockResolvedValue({ items: [market], page: 1, size: 20, total: 1 });

  const view = await loadSearch("market", undefined, undefined);

  expect(placesMock).toHaveBeenCalledWith({ category: null, q: "market", page: 1 });
  expect(eventsMock).toHaveBeenCalledWith({ q: "market", page: 1 });
  expect(noticesMock).toHaveBeenCalledWith({ q: "market", page: 1 });
  expect(view?.totals).toEqual({ place: 4, event: 1, notice: 0 });
  expect(view?.tab.type).toBe("place");
  expect(view?.requested).toBeNull();
});

test("opens on the first tab with results when none is picked", async () => {
  eventsMock.mockResolvedValue({ items: [market], page: 1, size: 20, total: 1 });

  const view = await loadSearch("market", undefined, undefined);

  expect(view?.tab).toEqual({ type: "event", result: { items: [market], page: 1, size: 20, total: 1 } });
});

test("keeps a picked tab, even an empty one", async () => {
  placesMock.mockResolvedValue(pageOf([placeSummary()]));

  const view = await loadSearch("market", "notice", undefined);

  expect(view?.tab.type).toBe("notice");
  expect(view?.requested).toBe("notice");
});

test("a page belongs to the picked tab; the others give their totals from page 1", async () => {
  eventsMock.mockResolvedValue({ items: [market], page: 2, size: 20, total: 21 });

  const view = await loadSearch("market", "event", "2");

  expect(eventsMock).toHaveBeenCalledWith({ q: "market", page: 2 });
  expect(placesMock).toHaveBeenCalledWith({ category: null, q: "market", page: 1 });
  expect(view?.page).toBe(2);
});

test("a later page without a tab is a page of places", async () => {
  placesMock.mockResolvedValue(pageOf([placeSummary()], { page: 2, total: 25 }));

  const view = await loadSearch("pizza", undefined, "2");

  expect(placesMock).toHaveBeenCalledWith({ category: null, q: "pizza", page: 2 });
  expect(view?.tab.type).toBe("place");
});

test("refuses a tab or a page that is not one, and a page past the end", async () => {
  await expect(loadSearch("pizza", "events", undefined)).resolves.toBeNull();
  await expect(loadSearch("pizza", "place", "abc")).resolves.toBeNull();
  expect(placesMock).not.toHaveBeenCalled();

  noticesMock.mockResolvedValue(empty<NoticeSummary>(3));
  await expect(loadSearch("pizza", "notice", "3")).resolves.toBeNull();
});
