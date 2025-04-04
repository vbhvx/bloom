import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { AppError } from "@/server/api/errors";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { recordActivity } from "@/server/identity/events";

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const res = await prisma.userSession.updateMany({ where: { id: (await params).id, userId: session.userId, revokedAt: null }, data: { revokedAt: new Date() } });
    if (res.count !== 1) throw new AppError("NOT_FOUND", "Session not found", 404);
    await recordActivity(session.userId, "session.revoked");
    return successResponse({ revoked: true, current: (await params).id === session.sid });
  } catch (err) {
    return handleApiError(err);
  }
}
