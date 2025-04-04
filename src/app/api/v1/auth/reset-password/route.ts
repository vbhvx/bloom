import { NextRequest } from "next/server";
import { z } from "zod";
import { clientInfo } from "@/server/security/session";
import { parseBody } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { resetPassword } from "@/server/identity/service";

const schema = z.object({ token: z.string().min(1).max(200), password: z.string().min(1).max(200) });

export async function POST(req: NextRequest) {
  try {
    const { token, password } = await parseBody(req, schema);
    await resetPassword(token, password, clientInfo(req));
    return successResponse({ message: "Password updated. Log in with your new password." });
  } catch (err) {
    return handleApiError(err);
  }
}
