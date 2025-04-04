import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { createApiKey, listApiKeys } from "@/server/identity/apikeys";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse({ keys: await listApiKeys(session.userId) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { name } = await parseBody(req, z.object({ name: z.string().trim().min(1, "Name the key").max(60) }));
    return successResponse(await createApiKey(session.userId, name), 201);
  } catch (err) {
    return handleApiError(err);
  }
}
