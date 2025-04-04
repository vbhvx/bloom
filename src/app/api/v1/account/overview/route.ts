import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { getChecklist, getOverview } from "@/server/account/overview";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    if (req.nextUrl.searchParams.get("only") === "checklist") {
      return successResponse({ checklist: await getChecklist(session.userId) });
    }
    return successResponse(await getOverview(session.userId));
  } catch (err) {
    return handleApiError(err);
  }
}
