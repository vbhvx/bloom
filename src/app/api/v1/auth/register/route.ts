import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { clientInfo } from "@/server/security/session";
import { setSessionCookie, parseBody } from "@/server/api/guard";
import { successResponse, handleApiError } from "@/server/api/response";
import { rateLimit } from "@/lib/rate-limit";
import { signUp } from "@/server/identity/service";

const registerSchema = z.object({
  name: z.string().trim().max(100).optional(),
  email: z.string().trim().email("Invalid email address").max(254),
  password: z.string().min(1, "Password is required"),
  plan: z.string().optional(),
  preferredCurrency: z.string().length(3).default("INR"),
  monthlyIncome: z.number().nonnegative().optional(),
  monthlyExpenses: z.number().nonnegative().optional(),
  timezone: z.string().max(64).default("Asia/Kolkata"),
});

export async function POST(req: NextRequest) {
  try {
    const info = clientInfo(req);
    rateLimit("signup-ip", info.ip || "unknown", 10, 3600);
    const data = await parseBody(req, registerSchema);
    const { user, token } = await signUp(data, info);
    const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
    return setSessionCookie(successResponse({ token, user: { ...user, profile } }, 201), token);
  } catch (err) {
    return handleApiError(err);
  }
}
