import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { clientInfo, createMfaToken } from "@/server/security/session";
import { parseBody, setMfaCookie, setSessionCookie } from "@/server/api/guard";
import { errorResponse, handleApiError, successResponse } from "@/server/api/response";
import { login } from "@/server/identity/service";

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(200),
  reactivate: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const result = await login(await parseBody(req, loginSchema), clientInfo(req));
    if (result.status === "deactivated") {
      return errorResponse("This account is deactivated. You can reactivate it.", 403, "ACCOUNT_DEACTIVATED");
    }
    if (result.status === "mfa") {
      return setMfaCookie(successResponse({ mfaRequired: true, methods: result.methods }), await createMfaToken(result.userId));
    }
    const profile = await prisma.userProfile.findUnique({ where: { userId: result.user.id } });
    // `token` is kept in the body for existing API clients; browsers use the HttpOnly cookie.
    return setSessionCookie(successResponse({ token: result.token, user: { ...result.user, profile } }), result.token);
  } catch (err) {
    return handleApiError(err);
  }
}
