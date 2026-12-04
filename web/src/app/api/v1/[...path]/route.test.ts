// @vitest-environment node
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { GET } from "./route";

beforeEach(() => {
  vi.stubEnv("API_BASE_URL", "http://api.test");
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function backendAnswers(status: number, body: string, contentType: string) {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response(body, { status, headers: { "Content-Type": contentType } }),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

test("forwards the path and query to the backend", async () => {
  const fetchMock = backendAnswers(200, '{"markers":[],"truncated":false}', "application/json");

  await GET(new Request("http://web.test/api/v1/map/markers?west=1&filter=food,cafe"));

  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/api/v1/map/markers?west=1&filter=food,cafe");
});

test("falls back to localhost when no base URL is set", async () => {
  vi.stubEnv("API_BASE_URL", "");
  const fetchMock = backendAnswers(200, "{}", "application/json");

  await GET(new Request("http://web.test/api/v1/places/x"));

  expect(fetchMock.mock.calls[0][0]).toBe("http://localhost:8080/api/v1/places/x");
});

test("passes the status, body and content type through", async () => {
  const problem = '{"title":"Not Found","status":404,"detail":"Place not found.","code":"NOT_FOUND"}';
  backendAnswers(404, problem, "application/problem+json");

  const response = await GET(new Request("http://web.test/api/v1/places/nope"));

  expect(response.status).toBe(404);
  expect(response.headers.get("Content-Type")).toBe("application/problem+json");
  expect(await response.text()).toBe(problem);
});

test("keeps an encoded path segment as one segment", async () => {
  const fetchMock = backendAnswers(200, "{}", "application/json");

  await GET(new Request("http://web.test/api/v1/places/a%2Fb%20c"));

  expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/api/v1/places/a%2Fb%20c");
});

test("does not forward a path that climbs out of /api/v1", async () => {
  const fetchMock = backendAnswers(200, '{"status":"UP"}', "application/json");

  const response = await GET(new Request("http://web.test/api/v1/%2e%2e/%2e%2e/actuator/health"));

  expect(response.status).toBe(404);
  expect(response.headers.get("Content-Type")).toBe("application/problem+json");
  expect(await response.json()).toMatchObject({ status: 404, code: "NOT_FOUND" });
  expect(fetchMock).not.toHaveBeenCalled();
});

test("answers 502 when the backend cannot be reached", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(async () => {
      throw new TypeError("fetch failed", { cause: new Error("connect ECONNREFUSED api.test:80") });
    }),
  );
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});

  const response = await GET(new Request("http://web.test/api/v1/map/markers?west=1"));
  const text = await response.text();

  expect(response.status).toBe(502);
  expect(response.headers.get("Content-Type")).toBe("application/problem+json");
  expect(JSON.parse(text)).toMatchObject({ status: 502, code: "INTERNAL_ERROR" });
  expect(text).not.toContain("api.test");
  expect(logged).toHaveBeenCalledTimes(1);
});

test("does not forward the visitor's cookies or authorization", async () => {
  const fetchMock = backendAnswers(200, "{}", "application/json");

  await GET(
    new Request("http://web.test/api/v1/map/markers", {
      headers: { Cookie: "session=secret", Authorization: "Bearer secret" },
    }),
  );

  const headers = new Headers(fetchMock.mock.calls[0][1]?.headers);
  expect(headers.has("cookie")).toBe(false);
  expect(headers.has("authorization")).toBe(false);
});

test("passes how long to keep the answer and its ETag to the browser", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn<typeof fetch>(
      async () =>
        new Response("{}", {
          status: 200,
          headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=60", ETag: '"0abc"' },
        }),
    ),
  );

  const response = await GET(new Request("http://web.test/api/v1/places/x"));

  expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
  expect(response.headers.get("ETag")).toBe('"0abc"');
});

test("asks again with the browser's ETag and answers 304 without a body", async () => {
  const fetchMock = vi.fn<typeof fetch>(
    async () => new Response(null, { status: 304, headers: { "Cache-Control": "public, max-age=60", ETag: '"0abc"' } }),
  );
  vi.stubGlobal("fetch", fetchMock);

  const response = await GET(new Request("http://web.test/api/v1/places/x", { headers: { "If-None-Match": '"0abc"' } }));

  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("If-None-Match")).toBe('"0abc"');
  expect(response.status).toBe(304);
  expect(await response.text()).toBe("");
  expect(response.headers.get("ETag")).toBe('"0abc"');
});

test("sends no other header of the visitor's to the backend", async () => {
  const fetchMock = backendAnswers(200, "{}", "application/json");

  await GET(new Request("http://web.test/api/v1/places/x", { headers: { Cookie: "ql_access=secret" } }));

  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("Cookie")).toBeNull();
});
