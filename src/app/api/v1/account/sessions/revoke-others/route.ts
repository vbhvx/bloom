import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { recordActivity } from "@/server/identity/events";
import { revokeAllSessions } from "@/server/identity/service";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await revokeAllSessions(session.userId, session.sid);
    await recordActivity(session.userId, "session.revoked_others");
    return successResponse({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
