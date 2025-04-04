import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { cancelSubscription } from "@/server/billing/service";

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await cancelSubscription(session.userId);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
