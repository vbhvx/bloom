import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { getBilling } from "@/server/billing/service";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse(await getBilling(session.userId));
  } catch (err) {
    return handleApiError(err);
  }
}
