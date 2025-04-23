"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bell, Check, Circle, Compass, KeyRound, LifeBuoy, MessageSquare, Plus } from "lucide-react";
import { api } from "@/lib/api/client";
import { activityLabel } from "@/lib/activity";
import { LIMIT_LABEL, LimitKey } from "@/lib/plans";
import { Card, Meter, formatDateTime } from "@/components/ui/kit";

interface Overview {
  plan: { key: string; name: string; limits: Record<LimitKey, number | null> };
  usage: Record<LimitKey, number>;
  checklist: Array<{ key: string; title: string; description: string; done: boolean; href: string }>;
  unreadNotifications: number;
  openConversations: number;
  activity: Array<{ id: string; action: string; detail: string | null; createdAt: string }>;
}

const ACTIONS = [
  { href: "/goals", label: "New goal", icon: Plus },
  { href: "/explore", label: "Browse instruments", icon: Compass },
  { href: "/security#api-keys", label: "Create an API key", icon: KeyRound },
  { href: "/help", label: "Get help", icon: LifeBuoy },
];

/** Dashboard additions from the account flow: quick actions, launch checklist, plan usage and recent activity. */
export function AccountOverview() {
  const [data, setData] = useState<Overview | null>(null);
  useEffect(() => { api<Overview>("/api/v1/account/overview").then(setData).catch(() => undefined); }, []);
  if (!data) return null;

  const remaining = data.checklist.filter((i) => !i.done);
  return (
    <div className="space-y-6" data-testid="account-overview">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/notifications" className="rounded-2xl border border-gray-800 bg-gray-900/60 p-4  hover:border-bloom-600"><Bell className="h-4 w-4 text-gray-400" /><p className="mt-2 text-2xl font-bold text-white">{data.unreadNotifications}</p><p className="text-xs text-gray-400">Unread notifications</p></Link>
        <Link href="/messages" className="rounded-2xl border border-gray-800 bg-gray-900/60 p-4  hover:border-bloom-600"><MessageSquare className="h-4 w-4 text-gray-400" /><p className="mt-2 text-2xl font-bold text-white">{data.openConversations}</p><p className="text-xs text-gray-400">Open conversations</p></Link>
        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-4 "><p className="text-xs text-gray-400">Active goals</p><p className="mt-2 text-2xl font-bold text-white">{data.usage.goals}</p></div>
        <div className="rounded-2xl border border-gray-800 bg-gray-900/60 p-4 "><p className="text-xs text-gray-400">Scenario runs this month</p><p className="mt-2 text-2xl font-bold text-white">{data.usage.scenarios}</p></div>
      </div>

      <div className="flex flex-wrap gap-2" aria-label="Quick actions">
        {ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className="inline-flex items-center gap-2 rounded-lg border border-gray-800 bg-gray-900/60 px-3.5 py-2 text-xs font-semibold text-gray-200  hover:bg-gray-800/40"><Icon className="h-3.5 w-3.5 text-bloom-400" />{label}</Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {remaining.length > 0 && (
          <Card title="Get started" description={`${data.checklist.length - remaining.length} of ${data.checklist.length} done`}>
            <ul className="space-y-3">
              {data.checklist.map((i) => (
                <li key={i.key} className="flex items-start gap-2.5 text-sm">
                  {i.done ? <Check className="mt-0.5 h-4 w-4 text-emerald-300" /> : <Circle className="mt-0.5 h-4 w-4 text-gray-300" />}
                  {i.done ? <span className="text-gray-400 line-through">{i.title}</span> : <Link href={i.href} className="font-medium text-white hover:text-bloom-400">{i.title}</Link>}
                </li>
              ))}
            </ul>
          </Card>
        )}
        <Card title={`${data.plan.name} plan usage`} description="Limits reset monthly where noted.">
          <div className="space-y-3">
            {(Object.keys(LIMIT_LABEL) as LimitKey[]).map((k) => <Meter key={k} label={LIMIT_LABEL[k]} used={data.usage[k]} max={data.plan.limits[k]} />)}
          </div>
          <Link href="/billing" className="mt-4 inline-block text-xs font-semibold text-bloom-400 hover:underline">Manage plan</Link>
        </Card>
        <Card title="Recent activity">
          {data.activity.length === 0 ? <p className="text-sm text-gray-400">Nothing yet.</p> : (
            <ul className="space-y-2.5">
              {data.activity.map((a) => <li key={a.id} className="text-sm text-gray-200">{activityLabel(a.action)}<span className="block text-xs text-gray-400">{formatDateTime(a.createdAt)}</span></li>)}
            </ul>
          )}
          <Link href="/profile" className="mt-3 inline-block text-xs font-semibold text-bloom-400 hover:underline">All activity</Link>
        </Card>
      </div>
    </div>
  );
}
