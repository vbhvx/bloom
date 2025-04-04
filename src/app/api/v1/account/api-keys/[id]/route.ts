import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { revokeApiKey } from "@/server/identity/apikeys";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await revokeApiKey(session.userId, (await params).id);
    return successResponse({ revoked: true });
  } catch (err) {
    return handleApiError(err);
  }
}
