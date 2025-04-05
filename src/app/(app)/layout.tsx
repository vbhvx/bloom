import { redirect } from "next/navigation";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { VerifyBanner } from "@/components/layout/VerifyBanner";
import { AuthProvider } from "@/components/auth/AuthContext";
import { currentPath, getCurrentUser, toClientUser } from "@/server/security/guard";

export const dynamic = "force-dynamic";

/**
 * Gate for every signed-in page: logged out goes to login (and comes back), and unfinished onboarding
 * sends every page to /onboarding. The demo investor is pre-populated and skips onboarding.
 */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(await currentPath())}`);
  if (!user.onboardedAt && !user.isDemoUser) redirect("/onboarding");
  return (
    <AuthProvider initialUser={await toClientUser(user)}>
      <Navbar />
      <VerifyBanner />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">{children}</main>
      <Footer />
    </AuthProvider>
  );
}
