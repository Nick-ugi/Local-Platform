import type { NextRequest } from "next/server";
import { forwardPost } from "@/lib/auth/forward";

/** Set the new password with the token from the link. */
export function POST(request: NextRequest): Promise<Response> {
  return forwardPost(request, "/auth/password-reset/confirm");
}
