import { UserStatus } from "@prisma/client";
import prisma from "@/lib/db";
import { AppError } from "@/server/api/errors";
import { recordActivity } from "./events";
import { confirmIdentity, revokeAllSessions } from "./service";

async function assertNotDemo(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId }, select: { isDemoUser: true } });
  if (u?.isDemoUser) throw new AppError("DEMO_LOCKED", "The demo account cannot be deactivated or deleted.", 403);
}

/** Password confirmed. Signs out everywhere and stops API keys (they check status); all data is kept. */
export async function deactivateAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  await prisma.user.update({ where: { id: userId }, data: { status: UserStatus.DEACTIVATED, deactivatedAt: new Date() } });
  await revokeAllSessions(userId);
  await recordActivity(userId, "account.deactivated");
}

/** Password confirmed. Removes the account and everything it owns; there is no grace period. */
export async function deleteAccount(userId: string, password: string) {
  await assertNotDemo(userId);
  await confirmIdentity(userId, password);
  // Every table that holds the user's data cascades from users (goals, scenarios, accounts, holdings, conversations,
  // sessions, keys, billing and support records), so one delete removes it all. Audit rows keep no user (SetNull).
  await prisma.user.delete({ where: { id: userId } });
}
