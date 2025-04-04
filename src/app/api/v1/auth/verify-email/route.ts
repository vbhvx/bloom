import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { verifyEmail } from "@/server/identity/service";

export async function POST(req: NextRequest) {
  try {
    const { token } = await parseBody(req, z.object({ token: z.string().min(1).max(200) }));
    await verifyEmail(token);
    return successResponse({ verified: true });
  } catch (err) {
    return handleApiError(err);
  }
}
