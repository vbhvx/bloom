import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo } from "@/server/security/session";
import { parseBody } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { requestPasswordReset } from "@/server/identity/service";

export async function POST(req: NextRequest) {
  try {
    const { email } = await parseBody(req, z.object({ email: z.string().trim().email().max(254) }));
    await requestPasswordReset(email, clientInfo(req));
    // Same answer whether or not the address has an account.
    return successResponse({ message: "If that address has an account, a reset link is on its way." });
  } catch (err) {
    return handleApiError(err);
  }
}
