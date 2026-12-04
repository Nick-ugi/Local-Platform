import type { ErrorCode, ProblemDetail } from "@queenstown/shared";
import { backendBaseUrl } from "@/lib/api/client";

const PREFIX = "/api/v1/";

/** The backend's headers that the browser gets too: the body's type and how long to keep it. */
const FORWARDED_HEADERS = ["Content-Type", "Cache-Control", "ETag"];

/**
 * Forwards a GET under /api/v1 to the backend, so that a browser only ever talks to this site.
 * Only the path, the query and If-None-Match go along: every API reached this way is a public read.
 * The backend's Cache-Control and ETag come back, so the browser keeps an answer for as long as the
 * backend allows and asks again with its ETag, which a 304 answers without the body.
 */
export async function GET(request: Request): Promise<Response> {
  // Parsing the URL has already resolved any "..", so a path that still starts with the prefix
  // cannot lead anywhere else on the backend.
  const { pathname, search } = new URL(request.url);
  if (!pathname.startsWith(PREFIX)) {
    return problem(404, "Not Found", "NOT_FOUND", "Not found.", pathname);
  }

  let answer: Response;
  try {
    const etag = request.headers.get("If-None-Match");
    answer = await fetch(`${backendBaseUrl()}${pathname}${search}`, {
      cache: "no-store",
      headers: etag ? { "If-None-Match": etag } : undefined,
    });
  } catch (cause) {
    console.error("The backend could not be reached.", cause);
    return problem(502, "Bad Gateway", "INTERNAL_ERROR", "The API could not be reached.", pathname);
  }

  const headers = new Headers();
  for (const name of FORWARDED_HEADERS) {
    const value = answer.headers.get(name);
    if (value) {
      headers.set(name, value);
    }
  }
  return new Response(answer.status === 304 ? null : answer.body, { status: answer.status, headers });
}

/** An error in the API's own format, for the failures that never reached the backend. */
function problem(status: number, title: string, code: ErrorCode, detail: string, instance: string): Response {
  const body: ProblemDetail = { title, status, detail, instance, code };
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/problem+json" },
  });
}
