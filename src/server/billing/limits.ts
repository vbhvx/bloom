import prisma from "@/lib/db";
import { AppError } from "@/server/api/errors";
import { LIMIT_LABEL, LimitKey, PLANS, isPlanKey, planOf, withinLimit } from "@/lib/plans";

const monthStart = () => {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1);
};

export async function usageOf(userId: string): Promise<Record<LimitKey, number>> {
  const [goals, scenarios, connections, apiKeys] = await Promise.all([
    prisma.financialGoal.count({ where: { userId, status: "ACTIVE" } }),
    prisma.planningScenario.count({ where: { userId, calculatedAt: { gte: monthStart() } } }),
    prisma.accountConnection.count({ where: { userId, status: { in: ["ACTIVE", "PENDING"] } } }),
    prisma.apiKey.count({ where: { userId, revokedAt: null } }),
  ]);
  return { goals, scenarios, connections, apiKeys };
}

/** Throws a 403 PLAN_LIMIT error when creating one more of `key` would pass the plan's limit. */
export async function assertWithinLimit(userId: string, key: LimitKey) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { plan: true, isDemoUser: true } });
  if (!user || user.isDemoUser) return;
  const plan = isPlanKey(user.plan) ? user.plan : "free";
  const current = (await usageOf(userId))[key];
  if (!withinLimit(plan, key, current)) {
    const max = PLANS[plan].limits[key];
    throw new AppError(
      "PLAN_LIMIT",
      `The ${planOf(plan).name} plan allows ${max} ${LIMIT_LABEL[key]}. Upgrade in Billing to add more.`,
      403,
      { limit: key, max }
    );
  }
}
