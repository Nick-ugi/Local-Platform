import type { TokenResponse } from "@queenstown/shared";
import { type NextRequest, NextResponse } from "next/server";
import { callBackend, relay, setSession } from "./server";

/**
 * The visitor's address as the proxy in front of this site (Caddy, Render) added it: the last entry
 * of X-Forwarded-For. Entries before it come from the visitor and could be anything. Null without a
 * proxy, as on a developer's machine.
 */
export function visitorAddress(request: NextRequest): string | null {
  const entries = (request.headers.get("X-Forwarded-For") ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return entries.at(-1) ?? null;
}

/**
 * Headers that tell the backend who the visitor is, for its limits on tries: without them every
 * visitor would be this server.
 *
 * On one server (deploy/) the backend trusts this server's X-Forwarded-For. On Render this server
 * calls the backend's public address and Render's proxy adds this server's own address, so the
 * address also goes in X-Visitor-Address with WEB_PROXY_SECRET, which the backend shares
 * (backend/README.md). The secret goes only to the backend.
 */
export function visitorHeaders(request: NextRequest): Record<string, string> {
  const visitor = visitorAddress(request);
  if (!visitor) {
    return {};
  }
  const headers: Record<string, string> = { "X-Forwarded-For": visitor };
  const secret = process.env.WEB_PROXY_SECRET;
  if (secret) {
    headers["X-Visitor-Address"] = visitor;
    headers["X-Web-Proxy-Secret"] = secret;
  }
  return headers;
}

/**
 * POST /api/auth/login and /api/auth/signup: the backend checks the email and password, the tokens
 * go into cookies, and the browser gets the account only. Errors pass through as Problem Details.
 */
export async function signIn(request: NextRequest, backendPath: "/auth/login" | "/auth/signup"): Promise<Response> {
  const headers = { "Content-Type": "application/json", ...visitorHeaders(request) };
  const answer = await callBackend(backendPath, { method: "POST", headers, body: await request.text() });
  if (!answer.ok) {
    return relay(answer);
  }
  const tokens = (await answer.json()) as TokenResponse;
  const response = NextResponse.json({ user: tokens.user }, { status: answer.status });
  setSession(response, tokens);
  return response;
}
