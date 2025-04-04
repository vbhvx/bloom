import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { resumeSubscription } from "@/server/billing/service";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await resumeSubscription(session.userId);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
