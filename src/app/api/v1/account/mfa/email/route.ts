import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { setEmailOtp } from "@/server/identity/mfa";

export async function PUT(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { enabled } = await parseBody(req, z.object({ enabled: z.boolean() }));
    await setEmailOtp(session.userId, enabled);
    return successResponse({ enabled });
  } catch (err) {
    return handleApiError(err);
  }
}
