import { NextRequest } from "next/server";
import { z } from "zod";
import prisma from "@/lib/db";
import { AppError } from "@/server/api/errors";
import { parseBody, requireUser } from "@/server/api/guard";
import { handleApiError, successResponse } from "@/server/api/response";
import { recordActivity } from "@/server/identity/events";

const userSelect = {
  id: true,
  email: true,
  name: true,
  role: true,
  isDemoUser: true,
  createdAt: true,
  onboardedAt: true,
  onboardingStep: true,
  emailVerifiedAt: true,
  plan: true,
  theme: true,
  timezone: true,
  occupation: true,
  organization: true,
  passwordSet: true,
  totpEnabledAt: true,
  emailOtpEnabled: true,
  status: true,
  profile: true,
  riskAssessments: { orderBy: { completedAt: "desc" as const }, take: 1 },
} as const;

type Row = NonNullable<Awaited<ReturnType<typeof load>>>;
const load = (userId: string) => prisma.user.findUnique({ where: { id: userId }, select: userSelect });
const shape = ({ riskAssessments, ...u }: Row) => ({ ...u, latestRiskAssessment: riskAssessments[0] || null });

const updateSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100).optional(),
  timezone: z.string().min(1).max(64).optional(),
  theme: z.enum(["system", "light", "dark"]).optional(),
  occupation: z.string().trim().max(100).optional(),
  organization: z.string().trim().max(100).optional(),
  locale: z.string().min(2).max(16).optional(),
  preferredCurrency: z.string().length(3).transform((c) => c.toUpperCase()).optional(),
  /** Number of onboarding steps completed so far. Can advance one step at a time. */
  onboardingStep: z.number().int().min(0).max(3).optional(),
  onboarded: z.boolean().optional(),
});

export async function GET(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const user = await load(session.userId);
    if (!user) throw new AppError("NOT_FOUND", "User not found", 404);
    return successResponse({ user: shape(user) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireUser(req, { allowApiKey: false });
    const input = await parseBody(req, updateSchema);
    const current = await prisma.user.findUnique({ where: { id: session.userId }, select: { onboardedAt: true, onboardingStep: true, isDemoUser: true } });
    if (!current) throw new AppError("NOT_FOUND", "User not found", 404);

    if (input.onboardingStep !== undefined && !current.onboardedAt && input.onboardingStep > current.onboardingStep + 1) {
      throw new AppError("STEP_LOCKED", "Finish the earlier steps first.", 409);
    }
    if (input.onboarded && !current.onboardedAt && !current.isDemoUser && current.onboardingStep < 3) {
      throw new AppError("STEP_LOCKED", "Finish every setup step before launching.", 409);
    }

    const { onboarded, onboardingStep, locale, preferredCurrency, ...fields } = input;
    await prisma.user.update({
      where: { id: session.userId },
      data: {
        ...fields,
        ...(onboardingStep !== undefined && !current.onboardedAt ? { onboardingStep: Math.max(onboardingStep, current.onboardingStep) } : {}),
        ...(onboarded && !current.onboardedAt ? { onboardedAt: new Date() } : {}),
      },
    });
    if (locale || preferredCurrency) {
      await prisma.userProfile.upsert({
        where: { userId: session.userId },
        update: { locale, preferredCurrency },
        create: { userId: session.userId, locale, preferredCurrency },
      });
    }
    if (onboarded && !current.onboardedAt) await recordActivity(session.userId, "onboarding.finished");
    return successResponse({ user: shape((await load(session.userId))!) });
  } catch (err) {
    return handleApiError(err);
  }
}
