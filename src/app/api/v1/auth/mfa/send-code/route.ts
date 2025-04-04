import { NextRequest } from "next/server";
import { readMfaToken } from "@/server/security/session";
import { mfaCookieOf } from "@/server/api/guard";
import { errorResponse, handleApiError, successResponse } from "@/server/api/response";
import { sendEmailOtp } from "@/server/identity/mfa";

export async function POST(req: NextRequest) {
  try {
    const userId = await readMfaToken(mfaCookieOf(req));
    if (!userId) return errorResponse("Your sign-in expired. Log in again.", 401, "MFA_EXPIRED");
    await sendEmailOtp(userId);
    return successResponse({ sent: true });
  } catch (err) {
    return handleApiError(err);
  }
}
