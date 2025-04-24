"use client";

import { useState } from "react";
import { MailWarning } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { api } from "@/lib/api/client";

/** Shown to signed-in users with an unverified email. Verification never blocks the app; it unlocks API keys and emailed codes. */
export function VerifyBanner() {
  const { user } = useAuth();
  const [state, setState] = useState<"idle" | "sent" | "failed">("idle");
  if (!user || user.isDemoUser || user.emailVerifiedAt) return null;

  const resend = async () => {
    try {
      await api("/api/v1/auth/resend-verification", { body: {} });
      setState("sent");
    } catch {
      setState("failed");
    }
  };

  return (
    <div role="status" className="border-b border-amber-800/40 bg-amber-950/40 px-4 py-2 text-xs text-amber-200 flex flex-wrap items-center justify-center gap-3">
      <span className="flex items-center gap-2"><MailWarning className="h-3.5 w-3.5" /> Verify your email to create API keys and turn on emailed codes.</span>
      <button type="button" onClick={resend} disabled={state === "sent"} className="font-semibold underline disabled:no-underline disabled:opacity-60">
        {state === "sent" ? "Link sent. Check your inbox." : state === "failed" ? "Could not send. Try again" : "Resend verification email"}
      </button>
    </div>
  );
}
