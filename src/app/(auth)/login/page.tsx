"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Sparkles } from "lucide-react";
import { api, ApiClientError } from "@/lib/api/client";
import { AuthShell, DarkError, DarkField, DarkSuccess, darkButton, darkInput } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";

const OAUTH_ERRORS: Record<string, string> = {
  oauth_failed: "Sign-in with that provider did not complete. Try again.",
  oauth_unavailable: "That sign-in option is not available.",
  deactivated: "This account is deactivated. Log in with your password to reactivate it.",
};

function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") && !next.includes("\\") ? next : null;
}

function LoginForm() {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(OAUTH_ERRORS[params.get("error") ?? ""] ?? null);
  const [deactivated, setDeactivated] = useState(false);
  const [loading, setLoading] = useState(false);
  const notice = params.get("notice");

  const submit = async (opts: { reactivate?: boolean; demo?: boolean } = {}) => {
    setError(null);
    setLoading(true);
    try {
      const body = opts.demo
        ? { email: "demo@bloom.invest", password: "BloomDemo@2026" }
        : { email, password, reactivate: opts.reactivate };
      const data = await api<{ mfaRequired?: boolean }>("/api/v1/auth/login", { body });
      // Full navigation so the server layouts see the new cookie (onboarding gate, return-to).
      window.location.assign(data.mfaRequired ? `/verify-otp${next ? `?next=${encodeURIComponent(next)}` : ""}` : next ?? "/dashboard");
    } catch (e) {
      if (e instanceof ApiClientError && e.code === "ACCOUNT_DEACTIVATED") setDeactivated(true);
      else setError((e as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Log in to Bloom"
      subtitle="Goal-first investing, simulated and educational"
      footer={<>New to Bloom? <Link href={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-bloom-400 underline hover:text-bloom-300">Create an account</Link></>}
    >
      <div className="rounded-xl border border-bloom-500/30 bg-gradient-to-r from-bloom-900/30 to-bloom-800/10 p-4 text-center">
        <div className="mb-1 flex items-center justify-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-bloom-400"><Sparkles className="h-3.5 w-3.5" /> Instant full access</div>
        <p className="mb-3 text-xs text-gray-300">Explore Bloom with a pre-loaded demo investor: goals, scenarios, a simulated portfolio and the compliance gates.</p>
        <button type="button" onClick={() => submit({ demo: true })} disabled={loading} className="flex w-full items-center justify-center gap-2 rounded-lg bg-bloom-500 px-4 py-2.5 text-sm font-medium text-white shadow-md shadow-bloom-600/30 hover:bg-bloom-400 disabled:opacity-50">
          Open the demo investor <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      <OAuthButtons next={next} />
      {notice === "reset" && <DarkSuccess>Password updated. Log in with your new password.</DarkSuccess>}
      {notice === "deactivated" && <DarkSuccess>Account deactivated. Log in any time to reactivate it.</DarkSuccess>}
      {notice === "deleted" && <DarkSuccess>Your account and data were permanently deleted.</DarkSuccess>}
      {error && <DarkError>{error}</DarkError>}

      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); submit(); }}>
        <DarkField label="Email address">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={darkInput} />
        </DarkField>
        <DarkField label="Password">
          <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Your password" className={darkInput} />
        </DarkField>
        <div className="text-right">
          <Link href="/forgot-password" className="text-xs text-bloom-400 underline hover:text-bloom-300">Forgot password?</Link>
        </div>
        {deactivated ? (
          <div className="space-y-2">
            <DarkError>This account is deactivated. Your data is kept. Reactivate it to continue.</DarkError>
            <button type="button" onClick={() => submit({ reactivate: true })} disabled={loading} className={darkButton}>Reactivate and log in</button>
          </div>
        ) : (
          <button type="submit" disabled={loading} className={darkButton}>{loading ? "Logging in..." : "Log in"}</button>
        )}
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
