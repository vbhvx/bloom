import prisma from "@/lib/db";
import { PLANS, isPlanKey } from "@/lib/plans";
import { usageOf } from "@/server/billing/limits";

export interface ChecklistItem {
  key: string;
  title: string;
  description: string;
  done: boolean;
  href: string;
}

/** The launch checklist shown in onboarding step 4 and on the dashboard. Each item is derived from real data. */
export async function getChecklist(userId: string): Promise<ChecklistItem[]> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const [goals, whatIf, connections, keys] = await Promise.all([
    prisma.financialGoal.count({ where: { userId } }),
    // The goal form saves an "Initial Plan" scenario itself; a what-if run is any other scenario.
    prisma.planningScenario.count({ where: { userId, NOT: { name: { endsWith: "Initial Plan" } } } }),
    prisma.accountConnection.count({ where: { userId } }),
    prisma.apiKey.count({ where: { userId, revokedAt: null } }),
  ]);
  return [
    { key: "figures", title: "Set your planning figures", description: "Currency, income, expenses, savings and risk comfort.", done: user.onboardingStep >= 3, href: "/settings" },
    { key: "verify", title: "Verify your email", description: "Needed for API keys and emailed codes.", done: !!user.emailVerifiedAt, href: "/profile" },
    { key: "goal", title: "Create your first goal", description: "A target amount, a date and a monthly amount.", done: goals > 0, href: "/goals" },
    { key: "scenario", title: "Run a what-if scenario", description: "Change returns or contributions and compare outcomes.", done: whatIf > 0, href: "/goals" },
    { key: "connection", title: "Connect a simulated account", description: "Try the Account Aggregator sandbox. No real bank is contacted.", done: connections > 0, href: "/connections" },
    { key: "apikey", title: "Create an API key", description: "Read your goals from your own tools.", done: keys > 0, href: "/security#api-keys" },
  ];
}

export async function getOverview(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const planKey = isPlanKey(user.plan) ? user.plan : "free";
  const [usage, checklist, unread, openThreads, activity] = await Promise.all([
    usageOf(userId),
    getChecklist(userId),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.supportThread.count({ where: { userId, status: "OPEN" } }),
    prisma.activityEvent.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 6 }),
  ]);
  return {
    plan: { key: planKey, name: PLANS[planKey].name, limits: PLANS[planKey].limits },
    usage,
    checklist,
    unreadNotifications: unread,
    openConversations: openThreads,
    activity: activity.map((a) => ({ id: a.id, action: a.action, detail: a.detail, createdAt: a.createdAt.toISOString() })),
  };
}
