import { NextRequest } from "next/server";
import { requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { removeCard, setDefaultCard } from "@/server/billing/service";

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await setDefaultCard(session.userId, (await params).id);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    await removeCard(session.userId, (await params).id);
    return successResponse({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
