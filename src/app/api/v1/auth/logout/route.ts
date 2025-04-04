import { NextRequest } from "next/server";
import { clearSessionCookie } from "@/server/api/guard";
import { successResponse } from "@/server/api/response";
import { getSessionFromRequest } from "@/server/security/session";
import { logoutSession } from "@/server/identity/service";

/** Revokes the server-side session (so the token stops working everywhere) and clears the cookie. */
export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req, { allowApiKey: false });
  await logoutSession(session?.sid).catch(() => undefined);
  return clearSessionCookie(successResponse({ success: true }));
}
