import { redirect } from "next/navigation";
import { getCurrentUser, currentPath } from "@/server/security/guard";

export const dynamic = "force-dynamic";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (user.onboardedAt || user.isDemoUser) redirect("/dashboard");
  return <>{children}</>;
}
