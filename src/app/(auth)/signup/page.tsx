"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { api } from "@/lib/api/client";
import { PLANS, formatPrice, isPlanKey } from "@/lib/plans";
import { AuthShell, DarkError, DarkField, darkButton, darkInput } from "@/components/auth/AuthShell";
import { OAuthButtons } from "@/components/auth/OAuthButtons";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];

function SignupForm() {
  const params = useSearchParams();
  const planParam = params.get("plan");
  const plan = isPlanKey(planParam) ? PLANS[planParam] : null;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState("INR");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await api("/api/v1/auth/register", {
        body: { name: name || undefined, email, password, plan: plan?.key, preferredCurrency: currency, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      });
      // Signed in already; a verification email was sent but does not block anything. Onboarding is next.
      window.location.assign("/onboarding");
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  };

  return (
    <AuthShell
      title="Create your Bloom account"
      subtitle="Free to start. Plan goals with simulated, educational data."
      footer={<>Already have an account? <Link href="/login" className="text-bloom-400 underline hover:text-bloom-300">Log in</Link></>}
    >
      {plan && (
        <div className="rounded-lg border border-bloom-500/30 bg-bloom-500/10 p-3 text-xs text-bloom-200" data-testid="plan-banner">
          You chose the <strong>{plan.name}</strong> plan ({formatPrice(plan.priceMinor)}/month{plan.priceMinor ? ", simulated billing: no real charge" : ""}). You can change it later in Billing.
        </div>
      )}
      <OAuthButtons />
      {error && <DarkError>{error}</DarkError>}
      <form className="space-y-4" onSubmit={submit}>
        <DarkField label="Name (optional)">
          <input type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jane Doe" className={darkInput} />
        </DarkField>
        <DarkField label="Email address">
          <input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" className={darkInput} />
        </DarkField>
        <DarkField label="Password (8+ characters)">
          <input type="password" required minLength={8} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={darkInput} />
        </DarkField>
        <DarkField label="Currency">
          <select value={currency} onChange={(e) => setCurrency(e.target.value)} className={darkInput}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </DarkField>
        <button type="submit" disabled={loading} className={darkButton}>{loading ? "Creating account..." : "Create account"}</button>
      </form>
    </AuthShell>
  );
}

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <SignupForm />
    </Suspense>
  );
}
