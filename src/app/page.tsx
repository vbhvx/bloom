import { redirect } from "next/navigation";
import { getCurrentUser, homeFor } from "@/server/security/guard";

export const dynamic = "force-dynamic";

/** Signed-out visitors get the static landing page via a rewrite (next.config.ts) before this runs. */
export default async function HomePage() {
  const user = await getCurrentUser();
  redirect(user ? homeFor(user) : "/landing/index.html");
}
