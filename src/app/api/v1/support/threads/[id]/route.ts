import { NextRequest } from "next/server";
import { z } from "zod";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { getThread, reply, setStatus } from "@/server/support/service";

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    return successResponse({ thread: await getThread(session.userId, (await params).id) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { body } = await parseBody(req, z.object({ body: z.string().trim().min(1).max(4000) }));
    await reply(session.userId, (await params).id, body);
    return successResponse({ ok: true }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const { status } = await parseBody(req, z.object({ status: z.enum(["OPEN", "CLOSED"]) }));
    await setStatus(session.userId, (await params).id, status);
    return successResponse({ status });
  } catch (err) {
    return handleApiError(err);
  }
}
