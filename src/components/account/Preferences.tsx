"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/components/auth/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { Button, Card, Field, Notice, inputClass, useAsync } from "@/components/ui/kit";

const LANGUAGES = [["en-IN", "English (India)"], ["en-US", "English (US)"], ["en-GB", "English (UK)"], ["hi-IN", "Hindi"]];
const CURRENCIES = ["INR", "USD", "EUR", "GBP", "AED", "SGD"];
const ZONES = ["Asia/Kolkata", "UTC", "Asia/Dubai", "Asia/Singapore", "Europe/London", "Europe/Berlin", "America/New_York", "America/Los_Angeles", "Australia/Sydney"];

interface Prefs { goalReminders: boolean; scenarioAlerts: boolean; productUpdates: boolean }

/** Language, time zone, theme, currency and email choices. Saved to the account, not the browser. */
export function Preferences() {
  const { user, updateProfile } = useAuth();
  const toast = useToast();
  const { busy, error, run } = useAsync();
  const [locale, setLocale] = useState("en-IN");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [theme, setTheme] = useState("system");
  const [currency, setCurrency] = useState("INR");
  const [prefs, setPrefs] = useState<Prefs | null>(null);

  useEffect(() => {
    if (!user) return;
    setLocale(user.profile?.locale || "en-IN");
    setTimezone(user.timezone || "Asia/Kolkata");
    setTheme(user.theme || "system");
    setCurrency(user.profile?.preferredCurrency || "INR");
  }, [user]);
  useEffect(() => {
    if (user) api<{ preferences: Prefs }>("/api/v1/account/preferences").then((d) => setPrefs(d.preferences)).catch(() => undefined);
  }, [user]);

  if (!user) return null;
  const zones = ZONES.includes(timezone) ? ZONES : [timezone, ...ZONES];

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      await updateProfile({ locale, timezone, theme: theme as "system" | "light" | "dark", preferredCurrency: currency });
      if (prefs) await api("/api/v1/account/preferences", { method: "PATCH", body: prefs });
      toast.success("Preferences saved.");
    });
  };

  return (
    <Card title="Preferences" description="Language, time zone, currency and which emails you receive.">
      <form onSubmit={save} className="space-y-4">
        {error && <Notice kind="error">{error}</Notice>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Language"><select value={locale} onChange={(e) => setLocale(e.target.value)} className={inputClass}>{LANGUAGES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Time zone"><select value={timezone} onChange={(e) => setTimezone(e.target.value)} className={inputClass}>{zones.map((z) => <option key={z}>{z}</option>)}</select></Field>
          <Field label="Currency"><select value={currency} onChange={(e) => setCurrency(e.target.value)} className={inputClass}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field label="Theme" hint="Saved to your account. Bloom's interface is dark for now."><select value={theme} onChange={(e) => setTheme(e.target.value)} className={inputClass}><option value="system">Match my device</option><option value="light">Light</option><option value="dark">Dark</option></select></Field>
        </div>
        {prefs && (
          <fieldset className="space-y-2">
            <legend className="text-xs font-semibold text-gray-200">Email me about</legend>
            {([["goalReminders", "Goals that are falling behind plan"], ["scenarioAlerts", "Scenario results that change a goal's outlook"], ["productUpdates", "Product news"]] as const).map(([k, label]) => (
              <label key={k} className="flex items-center gap-2 text-sm text-gray-200"><input type="checkbox" checked={prefs[k]} onChange={(e) => setPrefs({ ...prefs, [k]: e.target.checked })} className="h-4 w-4 rounded border-gray-700" /> {label}</label>
            ))}
          </fieldset>
        )}
        <Button type="submit" busy={busy} disabled={user.isDemoUser}>Save preferences</Button>
      </form>
    </Card>
  );
}
