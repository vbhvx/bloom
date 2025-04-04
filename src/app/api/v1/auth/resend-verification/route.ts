import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { resendVerification } from "@/server/identity/service";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await resendVerification(session.userId);
    return successResponse({ sent: true });
  } catch (err) {
    return handleApiError(err);
  }
}
