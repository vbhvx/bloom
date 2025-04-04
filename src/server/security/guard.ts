import { headers } from "next/headers";
import type { User } from "@prisma/client";
import prisma from "@/lib/db";
import { getSession } from "./session";

export const currentPath = async () => (await headers()).get("x-pathname") || "/dashboard";

/** The signed-in, active user from the database, or null. Server components and layouts only. */
export async function getCurrentUser() {
  const session = await getSession();
  if (!session) return null;
  return prisma.user.findUnique({ where: { id: session.userId } });
}

/** Destination after login when no `next` was given. Unfinished onboarding always wins. */
export const homeFor = (user: { onboardedAt: Date | null; isDemoUser: boolean }) =>
  user.onboardedAt || user.isDemoUser ? "/dashboard" : "/onboarding";

/** The account as the browser sees it. Never includes the password hash or the authenticator secret. */
export async function toClientUser(user: User) {
  const profile = await prisma.userProfile.findUnique({ where: { userId: user.id } });
  return JSON.parse(
    JSON.stringify({
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      isDemoUser: user.isDemoUser,
      onboardedAt: user.onboardedAt,
      onboardingStep: user.onboardingStep,
      emailVerifiedAt: user.emailVerifiedAt,
      plan: user.plan,
      theme: user.theme,
      timezone: user.timezone,
      occupation: user.occupation,
      organization: user.organization,
      passwordSet: user.passwordSet,
      totpEnabledAt: user.totpEnabledAt,
      emailOtpEnabled: user.emailOtpEnabled,
      profile,
    })
  );
}
