"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Check, Circle, Sparkles } from "lucide-react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { Button, Field, Notice, inputClass, useAsync } from "@/components/ui/kit";

const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];
const RISKS = [
  ["CONSERVATIVE", "Conservative: I prefer stability over growth"],
  ["MODERATE", "Moderate: a balance of growth and stability"],
  ["AGGRESSIVE", "Aggressive: I accept large swings for growth"],
] as const;
const STEPS = ["Profile", "Preferences", "Initial setup", "Launch checklist"];

interface Item { key: string; title: string; description: string; done: boolean }

function OnboardingContent() {
  const toast = useToast();
  const { user, isLoading, updateProfile } = useAuth();
  const { busy, error, run } = useAsync();

  const [step, setStep] = useState(0);
  const [ready, setReady] = useState(false);
  const [name, setName] = useState("");
  const [occupation, setOccupation] = useState("");
  const [theme, setTheme] = useState<"system" | "light" | "dark">("system");
  const [organization, setOrganization] = useState("");
  const [risk, setRisk] = useState<"CONSERVATIVE" | "MODERATE" | "AGGRESSIVE">("MODERATE");
  const [alerts, setAlerts] = useState({ goalReminders: true, scenarioAlerts: true, productUpdates: false });
  const [currency, setCurrency] = useState("INR");
  const [figures, setFigures] = useState({ monthlyIncome: "", monthlyExpenses: "", currentSavings: "" });
  const [items, setItems] = useState<Item[]>([]);
  const [resent, setResent] = useState(false);

  // Resume where the user left off; the server is the source of truth for how far they got.
  useEffect(() => {
    if (!user || ready) return;
    setName(user.name);
    setOccupation(user.occupation ?? "");
    setTheme((user.theme as typeof theme) || "system");
    setOrganization(user.organization ?? "");
    setRisk(user.profile?.riskTolerance ?? "MODERATE");
    setCurrency(user.profile?.preferredCurrency || "INR");
    setFigures({
      monthlyIncome: user.profile?.monthlyIncome != null ? String(user.profile.monthlyIncome) : "",
      monthlyExpenses: user.profile?.monthlyExpenses != null ? String(user.profile.monthlyExpenses) : "",
      currentSavings: user.profile?.currentSavings != null ? String(user.profile.currentSavings) : "",
    });
    setStep(Math.min(user.onboardingStep ?? 0, 3));
    setReady(true);
  }, [user, ready]);

  useEffect(() => {
    if (step === 3 && ready) api<{ checklist: Item[] }>("/api/v1/account/overview?only=checklist").then((d) => setItems(d.checklist)).catch(() => undefined);
  }, [step, ready]);

  if (isLoading || !user || !ready) return <div className="flex h-screen items-center justify-center text-gray-400">Loading...</div>;

  const advance = (done: number, save: () => Promise<unknown>) =>
    run(async () => {
      await save();
      await updateProfile({ onboardingStep: Math.max(done, user.onboardingStep ?? 0) });
      setStep(done);
    });

  const saveProfile = () => advance(1, () => updateProfile({ name: name.trim() || user.name, occupation: occupation.trim(), organization: organization.trim() }));
  const savePrefs = () =>
    advance(2, async () => {
      await updateProfile({ theme });
      await api("/api/v1/me/profile", { method: "PATCH", body: { riskTolerance: risk } });
      await api("/api/v1/account/preferences", { method: "PATCH", body: alerts });
    });
  const saveSetup = () =>
    advance(3, async () => {
      const body: Record<string, unknown> = { preferredCurrency: currency };
      for (const k of ["monthlyIncome", "monthlyExpenses", "currentSavings"] as const) if (figures[k] !== "") body[k] = Number(figures[k]);
      await api("/api/v1/me/profile", { method: "PATCH", body });
    });

  const finish = () =>
    run(async () => {
      await updateProfile({ onboarded: true });
      toast.success("Your plan is ready to start.");
      window.location.assign("/dashboard");
    });

  const resend = async () => {
    await run(() => api("/api/v1/auth/resend-verification", { body: {} }));
    setResent(true);
  };

  const Next = ({ onClick, label }: { onClick: () => void; label: string }) => (
    <Button onClick={onClick} busy={busy}>{label} <ArrowRight className="h-3.5 w-3.5" /></Button>
  );

  return (
    <div className="flex min-h-screen items-center justify-center bg-navy-950 p-4">
      <div className="w-full max-w-lg space-y-6">
        <ol className="flex flex-wrap items-center justify-center gap-2" aria-label="Setup progress">
          {STEPS.map((label, i) => (
            <li key={label} className="flex items-center gap-2 text-xs font-semibold" aria-current={i === step ? "step" : undefined}>
              <span className={`flex h-6 w-6 items-center justify-center rounded-full border ${i < step ? "border-bloom-500 bg-bloom-500 text-white" : i === step ? "border-bloom-500 text-white" : "border-gray-700 text-gray-400"}`}>
                {i < step ? <Check className="h-3 w-3" /> : i + 1}
              </span>
              <span className={i === step ? "text-white" : "text-gray-400"}>{label}</span>
              {i < STEPS.length - 1 && <span className="hidden h-px w-4 bg-gray-700 sm:block" />}
            </li>
          ))}
        </ol>

        <div className="space-y-6 rounded-2xl border border-gray-800 bg-gray-900/60 p-8 ">
          {error && <Notice kind="error">{error}</Notice>}

          {step === 0 && (
            <>
              <div className="space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-bloom-500 text-white"><Sparkles className="h-5 w-5" /></div>
                <h1 className="text-2xl font-bold tracking-tight text-white">Welcome to Bloom</h1>
                <p className="text-sm text-gray-400">Tell us who you are. This only shapes your own plans.</p>
              </div>
              <Field label="Your name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <Field label="Your role (optional)" hint="For example: designer, nurse, freelancer."><input value={occupation} onChange={(e) => setOccupation(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <Field label="Organization (optional)"><input value={organization} onChange={(e) => setOrganization(e.target.value)} maxLength={100} className={inputClass} /></Field>
              <div className="flex justify-end"><Next onClick={saveProfile} label="Continue" /></div>
            </>
          )}

          {step === 1 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-white">Preferences</h1>
                <p className="text-sm text-gray-400">How much risk you are comfortable with, your theme and which emails you want. Change them any time in Settings.</p>
              </div>
              <Field label="Risk comfort" hint="Used for education and scenario defaults. Bloom does not give personalised advice.">
                <select value={risk} onChange={(e) => setRisk(e.target.value as typeof risk)} className={inputClass}>
                  {RISKS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </Field>
              <Field label="Theme">
                <select value={theme} onChange={(e) => setTheme(e.target.value as typeof theme)} className={inputClass}>
                  <option value="system">Match my device</option>
                  <option value="light">Light</option>
                  <option value="dark">Dark</option>
                </select>
              </Field>
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold text-gray-200">Email me about</legend>
                {([["goalReminders", "Goals that are falling behind plan"], ["scenarioAlerts", "Scenario results that change a goal's outlook"], ["productUpdates", "Product news"]] as const).map(([k, label]) => (
                  <label key={k} className="flex items-center gap-2 text-sm text-gray-200">
                    <input type="checkbox" checked={alerts[k]} onChange={(e) => setAlerts({ ...alerts, [k]: e.target.checked })} className="h-4 w-4 rounded border-gray-700" /> {label}
                  </label>
                ))}
              </fieldset>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(0)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <Next onClick={savePrefs} label="Continue" />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-white">Initial setup</h1>
                <p className="text-sm text-gray-400">The figures your goals and scenarios start from. Leave any blank and add it later in Settings.</p>
              </div>
              <Field label="Currency"><select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {([["monthlyIncome", "Monthly income"], ["monthlyExpenses", "Monthly expenses"], ["currentSavings", "Current savings"]] as const).map(([k, label]) => (
                  <Field key={k} label={label}><input type="number" min="0" step="any" inputMode="decimal" value={figures[k]} onChange={(e) => setFigures({ ...figures, [k]: e.target.value })} className={inputClass} /></Field>
                ))}
              </div>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(1)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <Next onClick={saveSetup} label="Continue" />
              </div>
            </>
          )}

          {step === 3 && (
            <>
              <div className="space-y-1">
                <h1 className="text-2xl font-bold tracking-tight text-white">Launch checklist</h1>
                <p className="text-sm text-gray-400">Your first steps in Bloom. Everything here is simulated and educational. They stay on your dashboard until they are done.</p>
              </div>
              <ul className="space-y-3">
                {items.map((it) => (
                  <li key={it.key} className="flex items-start gap-3">
                    {it.done ? <Check className="mt-0.5 h-4 w-4 text-emerald-300" /> : <Circle className="mt-0.5 h-4 w-4 text-gray-300" />}
                    <div className="flex-1">
                      <p className={`text-sm font-medium ${it.done ? "text-gray-400 line-through" : "text-white"}`}>{it.title}</p>
                      <p className="text-xs text-gray-400">{it.description}</p>
                      {it.key === "verify" && !it.done && (
                        <button type="button" onClick={resend} disabled={resent} className="mt-1 text-xs font-semibold text-bloom-400 hover:underline disabled:text-gray-400">{resent ? "Link sent" : "Resend verification email"}</button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
              <div className="flex items-center justify-between">
                <Button variant="secondary" onClick={() => setStep(2)}><ArrowLeft className="h-3.5 w-3.5" /> Back</Button>
                <Button onClick={finish} busy={busy}>Finish onboarding <ArrowRight className="h-3.5 w-3.5" /></Button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default function OnboardingPage() {
  return <OnboardingContent />;
}
