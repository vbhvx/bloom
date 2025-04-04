import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { mfaStatus } from "@/server/identity/mfa";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse(await mfaStatus(session.userId));
  } catch (err) {
    return handleApiError(err);
  }
}
