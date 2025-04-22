import { notFound } from "next/navigation";
import prisma from "@/lib/db";

export const dynamic = "force-dynamic";

/** Development mail viewer: the app never sends real email, so verification and reset links are read here. */
export default async function DevMailPage({ searchParams }: { searchParams: Promise<{ to?: string }> }) {
  const { to } = await searchParams;
  if (process.env.NODE_ENV === "production" && process.env.MAIL_DEV_OUTBOX !== "1") notFound();
  const mails = await prisma.devEmail.findMany({
    where: to ? { toEmail: to.toLowerCase() } : undefined,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <h1 className="text-xl font-bold">Dev mail outbox</h1>
      <p className="text-sm text-gray-400">Nothing is sent. Messages are stored here only outside production.</p>
      {mails.length === 0 && <p className="text-sm">No mail yet.</p>}
      {mails.map((m) => (
        <article key={m.id} className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 text-sm" data-testid="dev-mail">
          <p className="font-semibold">{m.subject}</p>
          <p className="text-xs text-gray-400">To {m.toEmail} · {m.createdAt.toISOString()}</p>
          <pre className="mt-2 whitespace-pre-wrap text-xs">{m.body}</pre>
          {m.link && <a className="text-bloom-400 underline" href={m.link}>{m.link}</a>}
        </article>
      ))}
    </main>
  );
}
