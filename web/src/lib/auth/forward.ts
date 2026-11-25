import type { NextRequest } from "next/server";
import { callBackend, relay } from "./server";
import { visitorHeaders } from "./signIn";

/**
 * POST /api/auth/* calls that hold no session: the body goes to the backend with the visitor's
 * address, for its limit on tries, and the answer comes back as it is.
 */
export async function forwardPost(request: NextRequest, backendPath: string): Promise<Response> {
  const headers = { "Content-Type": "application/json", ...visitorHeaders(request) };
  return relay(await callBackend(backendPath, { method: "POST", headers, body: await request.text() }));
}
