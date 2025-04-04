import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { DEFAULT_NOTIFY } from "@/lib/notify-prefs";

const schema = z.object({
  goalReminders: z.boolean().optional(),
  scenarioAlerts: z.boolean().optional(),
  productUpdates: z.boolean().optional(),
});

const shape = (raw: unknown) => ({ ...DEFAULT_NOTIFY, ...(raw && typeof raw === "object" ? (raw as object) : {}) });

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { notifyPrefs: true } });
    return successResponse({ preferences: shape(user.notifyPrefs) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const input = await parseBody(req, schema);
    const user = await prisma.user.findUniqueOrThrow({ where: { id: session.userId }, select: { notifyPrefs: true } });
    const next = { ...shape(user.notifyPrefs), ...input };
    await prisma.user.update({ where: { id: session.userId }, data: { notifyPrefs: next } });
    return successResponse({ preferences: next });
  } catch (err) {
    return handleApiError(err);
  }
}
