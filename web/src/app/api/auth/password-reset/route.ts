import type { NextRequest } from "next/server";
import { forwardPost } from "@/lib/auth/forward";

/** Ask for a link to set a new password (204 whether or not the email has an account). */
export function POST(request: NextRequest): Promise<Response> {
  return forwardPost(request, "/auth/password-reset");
}
