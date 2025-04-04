import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const rows = await prisma.notification.findMany({ where: { userId: session.userId }, orderBy: { createdAt: "desc" }, take: 100 });
    return successResponse({
      notifications: rows.map((n) => ({ id: n.id, title: n.title, body: n.message, href: n.linkUrl, read: n.isRead, type: n.type, createdAt: n.createdAt.toISOString() })),
      unread: rows.filter((n) => !n.isRead).length,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

/** { all: true } marks everything read; { id } marks one. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const body = await parseBody(req, z.object({ all: z.boolean().optional(), id: z.string().optional() }));
    await prisma.notification.updateMany({
      where: { userId: session.userId, isRead: false, ...(body.all ? {} : { id: body.id ?? "none" }) },
      data: { isRead: true },
    });
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
