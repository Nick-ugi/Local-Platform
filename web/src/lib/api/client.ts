import { ApiError, requestJson } from "@queenstown/shared";

// ApiError and the reading of error responses are shared with the app (shared/src/http.ts).
export { ApiError };
export type { ApiErrorCode } from "@queenstown/shared";

const DEFAULT_BASE_URL = "http://localhost:8080";

/** Where the backend is. Only the server knows this; a browser calls the site's own origin. */
export function backendBaseUrl(): string {
  return process.env.API_BASE_URL || DEFAULT_BASE_URL;
}

/**
 * How long the server keeps a public answer before asking the backend again: the backend's own
 * max-age (docs/plans/2026-12-04-week24-public-cache.md). Only answers of 200 are kept.
 */
export const SERVER_REVALIDATE_SECONDS = 60;

/**
 * GET /api/v1{path}, a public read. On the server the request goes straight to the backend, and the
 * answer is kept for SERVER_REVALIDATE_SECONDS, so visitors opening the same page within a minute
 * share one request. In a browser it goes to this site's own /api/v1, which
 * app/api/v1/[...path]/route.ts forwards, so no CORS is involved; the browser keeps the answer as
 * the backend's Cache-Control says.
 *
 * Rejects with an ApiError for every failure. A request the caller cancelled is not a failure:
 * it rejects with the abort error itself.
 */
export function apiGet<T>(path: string, options: { signal?: AbortSignal } = {}): Promise<T> {
  if (typeof window === "undefined") {
    return requestJson<T>(`${backendBaseUrl()}/api/v1${path}`, {
      next: { revalidate: SERVER_REVALIDATE_SECONDS },
      signal: options.signal,
    });
  }
  return requestJson<T>(`/api/v1${path}`, { signal: options.signal });
}
