import type { Page } from "@queenstown/shared";
import { act, renderHook } from "@testing-library/react-native";
import { usePagedList } from "../usePagedList";

function page(items: string[], pageNumber: number, total: number): Page<string> {
  return { items, page: pageNumber, size: 2, total };
}

/** The items are their own keys. */
const same = (item: string) => item;

/** A request the test settles by hand. */
function pending() {
  let resolve!: (value: Page<string>) => void;
  const promise = new Promise<Page<string>>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

test("loads the first page, then the next one when asked, and no further than the end", async () => {
  const first = pending();
  const load = jest.fn((pageNumber: number) =>
    pageNumber === 1 ? first.promise : Promise.resolve(page(["c"], 2, 3)),
  );
  const { result } = await renderHook(() => usePagedList("events", load, same));
  expect(result.current.status).toBe("loading");

  await act(async () => first.resolve(page(["a", "b"], 1, 3)));
  expect(result.current).toMatchObject({ status: "ready", items: ["a", "b"], total: 3, more: "idle" });

  await act(async () => result.current.loadMore());
  expect(result.current.items).toEqual(["a", "b", "c"]);

  await act(async () => result.current.loadMore());
  expect(load).toHaveBeenCalledTimes(2);
});

test("a new list cancels the old one, whose late answer does not land in it", async () => {
  const week = pending();
  const loads = {
    week: jest.fn((_page: number, _signal: AbortSignal) => week.promise),
    month: jest.fn(async () => page(["m"], 1, 1)),
  };
  const { result, rerender } = await renderHook(({ key }: { key: "week" | "month" }) => usePagedList(key, loads[key], same), {
    initialProps: { key: "week" as "week" | "month" },
  });
  const weekSignal = loads.week.mock.calls[0][1];

  await rerender({ key: "month" });
  await act(async () => {});
  await act(async () => week.resolve(page(["w"], 1, 1)));

  expect(weekSignal.aborted).toBe(true);
  expect(result.current.items).toEqual(["m"]);
});

test("a failed first page says so and is asked again on retry", async () => {
  const load = jest.fn().mockRejectedValueOnce(new Error("offline")).mockResolvedValue(page(["a"], 1, 1));
  const { result } = await renderHook(() => usePagedList("notices", load, same));
  await act(async () => {});
  expect(result.current.status).toBe("error");

  await act(async () => result.current.retry());

  expect(result.current).toMatchObject({ status: "ready", items: ["a"] });
});

test("a failed next page keeps the list and is asked again on retry", async () => {
  const load = jest
    .fn()
    .mockResolvedValueOnce(page(["a", "b"], 1, 3))
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(page(["c"], 2, 3));
  const { result } = await renderHook(() => usePagedList("events", load, same));
  await act(async () => {});

  await act(async () => result.current.loadMore());
  expect(result.current).toMatchObject({ status: "ready", items: ["a", "b"], more: "error" });

  await act(async () => result.current.retry());
  expect(result.current.items).toEqual(["a", "b", "c"]);
});

test("a failed next page is asked for again only by retry, not each time the list asks for more", async () => {
  const load = jest.fn((pageNumber: number) =>
    pageNumber === 1 ? Promise.resolve(page(["a", "b"], 1, 3)) : Promise.reject(new Error("offline")),
  );
  const { result } = await renderHook(() => usePagedList("notices", load, same));
  await act(async () => {});

  await act(async () => result.current.loadMore());
  expect(result.current.more).toBe("error");

  // The error row changes the list's height, and the list asks for more again.
  await act(async () => result.current.loadMore());
  expect(load).toHaveBeenCalledTimes(2);

  load.mockImplementation(async (pageNumber: number) => page(["c"], pageNumber, 3));
  await act(async () => result.current.retry());
  expect(result.current.items).toEqual(["a", "b", "c"]);
});

test("an item a later page brings again is shown once", async () => {
  // A notice published between the pages pushes "b" onto page 2 as well.
  const load = jest.fn(async (pageNumber: number) => (pageNumber === 1 ? page(["a", "b"], 1, 4) : page(["b", "c"], 2, 4)));
  const { result } = await renderHook(() => usePagedList("notices", load, same));
  await act(async () => {});

  await act(async () => result.current.loadMore());

  expect(result.current.items).toEqual(["a", "b", "c"]);
});
