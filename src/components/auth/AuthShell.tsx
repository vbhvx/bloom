import React from "react";
import Link from "next/link";

/** Dark centred card used by login, signup, recovery and verification pages (matches the original Bloom login). */
export function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-navy-950 py-12 sm:px-6 lg:px-8">
      <div className="text-center sm:mx-auto sm:w-full sm:max-w-md">
        <Link href="/" aria-label="Bloom home" className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-bloom-500 text-2xl font-extrabold text-white shadow-lg shadow-bloom-500/30">B</Link>
        <h1 className="text-2xl font-extrabold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-2 text-sm text-gray-400">{subtitle}</p>}
      </div>
      <div className="mt-8 px-4 sm:mx-auto sm:w-full sm:max-w-md sm:px-0">
        <div className="space-y-5 rounded-2xl border border-gray-700/80 bg-gray-900/70 px-6 py-8 shadow-2xl backdrop-blur sm:px-10">{children}</div>
        {footer && <div className="mt-6 text-center text-xs text-gray-400">{footer}</div>}
      </div>
    </div>
  );
}

export const darkInput =
  "w-full rounded-lg border border-gray-700 bg-navy-950 px-3 py-2 text-sm text-white placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-bloom-500";

export function DarkField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-gray-300">{label}</span>
      {children}
    </label>
  );
}

export function DarkError({ children }: { children: React.ReactNode }) {
  return <div role="alert" className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-medium text-rose-300">{children}</div>;
}

export function DarkSuccess({ children }: { children: React.ReactNode }) {
  return <div role="status" className="rounded-lg border border-emerald-500/20 bg-emerald-500/10 p-3 text-xs font-medium text-emerald-300">{children}</div>;
}

export const darkButton =
  "w-full rounded-lg bg-bloom-500 px-4 py-2.5 text-sm font-medium text-white  transition-all hover:bg-bloom-400 disabled:opacity-50";
