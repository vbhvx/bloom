"use client";

import React from "react";
import { Loader2 } from "lucide-react";

/** Shared building blocks for the account pages. They reuse Bloom's slate and indigo look. */

export const inputClass =
  "w-full rounded-lg border border-gray-700 bg-gray-900/60 px-3 py-2.5 text-sm text-white outline-none placeholder:text-gray-400 focus:border-bloom-500 focus:ring-2 focus:ring-bloom-500/20 disabled:bg-gray-800/40 disabled:text-gray-400";

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-400">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function Card({ title, description, children, id, tone = "default" }: { title?: string; description?: string; children: React.ReactNode; id?: string; tone?: "default" | "danger" }) {
  return (
    <section id={id} className={`scroll-mt-6 rounded-2xl border bg-gray-900/60 p-6  ${tone === "danger" ? "border-rose-800/60" : "border-gray-800"}`}>
      {title && <h2 className={`text-base font-semibold ${tone === "danger" ? "text-rose-300" : "text-white"}`}>{title}</h2>}
      {description && <p className="mt-1 text-sm text-gray-400">{description}</p>}
      <div className={title ? "mt-4" : ""}>{children}</div>
    </section>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-semibold text-gray-200">{label}</span>
      {children}
      {hint && <span className="block text-xs text-gray-400">{hint}</span>}
    </label>
  );
}

type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger"; busy?: boolean };

export function Button({ variant = "primary", busy, children, className = "", disabled, ...rest }: ButtonProps) {
  const styles = {
    primary: "bg-bloom-500 text-white hover:bg-bloom-400",
    secondary: "border border-gray-700 bg-gray-900/60 text-gray-200 hover:bg-gray-800/40",
    danger: "bg-rose-600 text-white hover:bg-rose-500",
  }[variant];
  return (
    <button {...rest} disabled={disabled || busy} className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium  disabled:opacity-50 ${styles} ${className}`}>
      {busy && <Loader2 className="h-4 w-4 animate-spin" />}
      {children}
    </button>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "success" | "warn"; children: React.ReactNode }) {
  const tone = { info: "border-bloom-800/60 bg-bloom-900/30 text-bloom-200", error: "border-rose-800/60 bg-rose-950/40 text-rose-300", success: "border-emerald-800/60 bg-emerald-950/40 text-emerald-300", warn: "border-amber-800/60 bg-amber-950/40 text-amber-200" }[kind];
  return <div role={kind === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2.5 text-sm ${tone}`}>{children}</div>;
}

export function Meter({ label, used, max }: { label: string; used: number; max: number | null }) {
  const pct = max ? Math.min(100, Math.round((used / max) * 100)) : 0;
  return (
    <div>
      <div className="flex justify-between text-xs">
        <span className="font-medium text-gray-200">{label}</span>
        <span className="text-gray-400">{used}{max === null ? " (unlimited)" : ` of ${max}`}</span>
      </div>
      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-gray-800">
        <div className={`h-full rounded-full ${pct >= 100 ? "bg-rose-500" : pct >= 80 ? "bg-amber-500" : "bg-bloom-500"}`} style={{ width: `${max === null ? 4 : pct}%` }} />
      </div>
    </div>
  );
}

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
export const formatDateTime = (iso: string) => new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function useAsync() {
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const run = async <T,>(fn: () => Promise<T>): Promise<T | undefined> => {
    setBusy(true);
    setError(null);
    try {
      return await fn();
    } catch (e: any) {
      setError(e.message || "Something went wrong.");
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, setError, run };
}
