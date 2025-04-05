"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CreditCard, KeyRound, LifeBuoy, LogOut, Save, Settings, UserCircle } from "lucide-react";
import { Preferences } from "@/components/account/Preferences";
import { DangerZone } from "@/components/account/DangerZone";

type Risk = "CONSERVATIVE" | "MODERATE" | "AGGRESSIVE";

interface Profile {
  preferredCurrency?: string | null;
  monthlyIncome?: string | number | null;
  monthlyExpenses?: string | number | null;
  currentSavings?: string | number | null;
  riskTolerance?: Risk | null;
}

interface Me {
  email: string;
  name: string | null;
  isDemoUser: boolean;
  profile: Profile | null;
}

const toInput = (v: string | number | null | undefined) => (v === null || v === undefined ? "" : String(v));

export default function SettingsPage() {
  const [me, setMe] = useState<Me | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "signed-out" | "error">("loading");
  const [form, setForm] = useState({ monthlyIncome: "", monthlyExpenses: "", currentSavings: "", riskTolerance: "" as Risk | "" });
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/v1/me")
      .then(async (res) => {
        if (res.status === 401) return setStatus("signed-out");
        if (!res.ok) return setStatus("error");
        const { user } = await res.json();
        setMe(user);
        setForm({
          monthlyIncome: toInput(user.profile?.monthlyIncome),
          monthlyExpenses: toInput(user.profile?.monthlyExpenses),
          currentSavings: toInput(user.profile?.currentSavings),
          riskTolerance: user.profile?.riskTolerance ?? "",
        });
        setStatus("ready");
      })
      .catch(() => setStatus("error"));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const body: Record<string, unknown> = {};
    for (const key of ["monthlyIncome", "monthlyExpenses", "currentSavings"] as const) {
      if (form[key] !== "") body[key] = Number(form[key]);
    }
    if (form.riskTolerance) body.riskTolerance = form.riskTolerance;
    const res = await fetch("/api/v1/me/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    setSaving(false);
    setNotice(res.ok ? "Saved. Your goals and scenarios use these figures." : "Could not save. Check the numbers and try again.");
  }

  async function handleLogout() {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  const field = "w-full bg-gray-900 border border-gray-800 rounded-lg px-3 py-2 min-h-[44px] text-gray-100";

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="border-b border-gray-800 pb-4">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="w-6 h-6 text-bloom-400" />
          Settings
        </h1>
        <p className="text-sm text-gray-400 mt-1">Your account, the figures your plans start from, and signing out.</p>
      </div>

      {status === "loading" && <p className="text-sm text-gray-400">Loading your account…</p>}
      {status === "error" && <p className="text-sm text-rose-400">Your account could not load. Refresh the page to try again.</p>}
      {status === "signed-out" && <p className="text-sm text-gray-400">You are not signed in.</p>}

      {me && (
        <>
          <section className="bg-gray-900/60 border border-gray-800 rounded-xl p-6 space-y-3">
            <h2 className="font-semibold text-white flex items-center gap-2"><UserCircle className="w-5 h-5 text-bloom-400" />Account</h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
              <div><dt className="text-gray-500">Name</dt><dd className="text-gray-100 font-medium">{me.name ?? "Not set"}</dd></div>
              <div><dt className="text-gray-500">Email</dt><dd className="text-gray-100 font-medium">{me.email}</dd></div>
              <div><dt className="text-gray-500">Currency</dt><dd className="text-gray-100 font-medium">{me.profile?.preferredCurrency ?? "Not set"}</dd></div>
              <div><dt className="text-gray-500">Account type</dt><dd className="text-gray-100 font-medium">{me.isDemoUser ? "Demo (can be reset from the menu)" : "Investor"}</dd></div>
            </dl>
          </section>

          <form onSubmit={handleSave} className="bg-gray-900/60 border border-gray-800 rounded-xl p-6 space-y-4">
            <h2 className="font-semibold text-white">Planning figures</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {([
                ["monthlyIncome", "Monthly income"],
                ["monthlyExpenses", "Monthly expenses"],
                ["currentSavings", "Current savings"],
              ] as const).map(([key, label]) => (
                <label key={key} className="space-y-1 text-sm">
                  <span className="text-gray-400">{label}</span>
                  <input type="number" min="0" step="any" inputMode="decimal" value={form[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })} className={field} />
                </label>
              ))}
            </div>
            <label className="block space-y-1 text-sm">
              <span className="text-gray-400">Risk tolerance</span>
              <select value={form.riskTolerance} onChange={(e) => setForm({ ...form, riskTolerance: e.target.value as Risk | "" })} className={field}>
                <option value="">Not set</option>
                <option value="CONSERVATIVE">Conservative</option>
                <option value="MODERATE">Moderate</option>
                <option value="AGGRESSIVE">Aggressive</option>
              </select>
            </label>
            <div className="flex items-center gap-4">
              <button type="submit" disabled={saving} className="flex items-center gap-2 bg-bloom-500 hover:bg-bloom-400 text-white font-semibold rounded-lg px-4 py-2 min-h-[44px] disabled:opacity-60">
                <Save className="w-4 h-4" /> {saving ? "Saving…" : "Save the figures"}
              </button>
              <p role="status" className="text-sm text-gray-400">{notice}</p>
            </div>
          </form>

          <Preferences />
        </>
      )}

      <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Link href="/help" className="bg-gray-900/60 border border-gray-800 rounded-xl p-5 hover:border-bloom-500/50 transition">
          <LifeBuoy className="w-5 h-5 text-bloom-400" />
          <h3 className="font-semibold text-white mt-3">Help and support</h3>
          <p className="text-sm text-gray-400 mt-1">Search help articles or message the team.</p>
        </Link>
        <Link href="/billing" className="bg-gray-900/60 border border-gray-800 rounded-xl p-5 hover:border-bloom-500/50 transition">
          <CreditCard className="w-5 h-5 text-bloom-400" />
          <h3 className="font-semibold text-white mt-3">Billing and plan</h3>
          <p className="text-sm text-gray-400 mt-1">Plan, simulated cards and invoices. No money moves.</p>
        </Link>
        <Link href="/security" className="bg-gray-900/60 border border-gray-800 rounded-xl p-5 hover:border-bloom-500/50 transition">
          <KeyRound className="w-5 h-5 text-bloom-400" />
          <h3 className="font-semibold text-white mt-3">Security</h3>
          <p className="text-sm text-gray-400 mt-1">Two-factor, password, sessions and API keys.</p>
        </Link>
        {status === "ready" && (
          <button type="button" onClick={handleLogout} className="text-left bg-gray-900/60 border border-gray-800 rounded-xl p-5 hover:border-rose-500/50 transition">
            <LogOut className="w-5 h-5 text-rose-400" />
            <h3 className="font-semibold text-white mt-3">Sign out</h3>
            <p className="text-sm text-gray-400 mt-1">End this session on this device.</p>
          </button>
        )}
      </section>

      {status === "ready" && <DangerZone />}
    </div>
  );
}
