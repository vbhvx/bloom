"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CreditCard, Trash2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api/client";
import { LIMIT_LABEL, LimitKey, PLANS, PLAN_ORDER, PlanKey, formatPrice } from "@/lib/plans";
import { Button, Card, Field, Meter, Notice, PageHeader, formatDate, inputClass, useAsync } from "@/components/ui/kit";

interface Billing {
  plan: PlanKey;
  subscription: { cancelAtPeriodEnd: boolean; currentPeriodEnd: string };
  cards: Array<{ id: string; brand: string; last4: string; expMonth: number; expYear: number; isDefault: boolean }>;
  invoices: Array<{ id: string; number: string; plan: string; amountMinor: number; status: string; description: string; issuedAt: string }>;
  usage: Record<LimitKey, number>;
}

function BillingContent() {
  const toast = useToast();
  const { busy, error, run } = useAsync();
  const [data, setData] = useState<Billing | null>(null);
  const [card, setCard] = useState({ number: "", expMonth: "", expYear: "" });
  const load = useCallback(() => api<Billing>("/api/v1/billing").then(setData), []);
  useEffect(() => { load(); }, [load]);
  if (!data) return <><p className="text-sm text-gray-400">Loading...</p></>;

  const act = (fn: () => Promise<unknown>, ok: string) => run(async () => { await fn(); await load(); toast.success(ok); });
  const current = PLANS[data.plan];

  return (
    <>
      <PageHeader title="Billing and subscription" subtitle="Billing is simulated. No payment provider is contacted and no money moves." />
      {error && <div className="mb-4"><Notice kind="error">{error}</Notice></div>}

      <div className="space-y-6">
        <Card title={`Current plan: ${current.name}`} description={`${formatPrice(current.priceMinor)} per month (simulated).`}>
          {data.plan !== "free" && (
            <p className="mb-4 text-sm text-gray-300">
              {data.subscription.cancelAtPeriodEnd ? `Ends on ${formatDate(data.subscription.currentPeriodEnd)}, then moves to Free.` : `Renews on ${formatDate(data.subscription.currentPeriodEnd)}.`}
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {(Object.keys(LIMIT_LABEL) as LimitKey[]).map((k) => <Meter key={k} label={LIMIT_LABEL[k]} used={data.usage[k]} max={current.limits[k]} />)}
          </div>
          {data.plan !== "free" && (
            <div className="mt-4">
              {data.subscription.cancelAtPeriodEnd
                ? <Button variant="secondary" busy={busy} onClick={() => act(() => api("/api/v1/billing/resume", { body: {} }), "Subscription resumed.")}>Resume subscription</Button>
                : <Button variant="secondary" busy={busy} onClick={() => act(() => api("/api/v1/billing/cancel", { body: {} }), "Subscription will end at period end.")}>Cancel at period end</Button>}
            </div>
          )}
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          {PLAN_ORDER.map((key) => {
            const plan = PLANS[key];
            const isCurrent = key === data.plan;
            const upgrade = PLAN_ORDER.indexOf(key) > PLAN_ORDER.indexOf(data.plan);
            return (
              <div key={key} className={`rounded-2xl border bg-gray-900/60 p-5  ${isCurrent ? "border-bloom-500 ring-1 ring-bloom-500" : "border-gray-800"}`}>
                <h3 className="font-semibold text-white">{plan.name}</h3>
                <p className="mt-1 text-2xl font-bold text-white">{formatPrice(plan.priceMinor)}<span className="text-sm font-normal text-gray-400">/month</span></p>
                <ul className="mt-3 space-y-1 text-sm text-gray-300">{plan.features.map((f) => <li key={f}>{f}</li>)}</ul>
                <div className="mt-4">
                  {isCurrent ? <span className="text-xs font-semibold text-bloom-400">Your plan</span> : (
                    <Button variant={upgrade ? "primary" : "secondary"} busy={busy} className="w-full" onClick={() => act(() => api("/api/v1/billing/plan", { body: { plan: key } }), `Switched to ${plan.name}.`)}>
                      {upgrade ? "Upgrade" : "Downgrade"} to {plan.name}
                    </Button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <Card title="Payment cards" description="Simulated. Use any number that passes the card check, for example 4242 4242 4242 4242. Only the brand and last four digits are kept.">
          <ul className="mb-4 divide-y divide-gray-800">
            {data.cards.length === 0 && <li className="py-2 text-sm text-gray-400">No cards yet. Paid plans need one.</li>}
            {data.cards.map((c) => (
              <li key={c.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="flex items-center gap-2 text-white"><CreditCard className="h-4 w-4 text-gray-400" /> {c.brand} ending {c.last4} <span className="text-xs text-gray-400">exp {String(c.expMonth).padStart(2, "0")}/{c.expYear}</span>{c.isDefault && <span className="rounded bg-bloom-900/30 px-1.5 text-[10px] font-semibold text-bloom-400">DEFAULT</span>}</span>
                <span className="flex gap-3 text-xs font-semibold">
                  {!c.isDefault && <button type="button" onClick={() => act(() => api(`/api/v1/billing/cards/${c.id}`, { method: "PATCH", body: {} }), "Default card updated.")} className="text-bloom-400 hover:underline">Make default</button>}
                  <button type="button" aria-label={`Remove card ending ${c.last4}`} onClick={() => act(() => api(`/api/v1/billing/cards/${c.id}`, { method: "DELETE" }), "Card removed.")} className="text-rose-400 hover:underline"><Trash2 className="h-3.5 w-3.5" /></button>
                </span>
              </li>
            ))}
          </ul>
          <form className="grid gap-3 sm:grid-cols-[1fr_90px_100px_auto]" onSubmit={(e) => { e.preventDefault(); act(async () => { await api("/api/v1/billing/cards", { body: { number: card.number, expMonth: Number(card.expMonth), expYear: Number(card.expYear) } }); setCard({ number: "", expMonth: "", expYear: "" }); }, "Card added."); }}>
            <Field label="Card number"><input value={card.number} onChange={(e) => setCard({ ...card, number: e.target.value })} inputMode="numeric" autoComplete="off" placeholder="4242 4242 4242 4242" required className={inputClass} /></Field>
            <Field label="Month"><input value={card.expMonth} onChange={(e) => setCard({ ...card, expMonth: e.target.value })} inputMode="numeric" placeholder="12" required className={inputClass} /></Field>
            <Field label="Year"><input value={card.expYear} onChange={(e) => setCard({ ...card, expYear: e.target.value })} inputMode="numeric" placeholder="2030" required className={inputClass} /></Field>
            <div className="flex items-end"><Button type="submit" busy={busy}>Add card</Button></div>
          </form>
        </Card>

        <Card title="Invoices" description="Records of simulated charges.">
          {data.invoices.length === 0 ? <p className="text-sm text-gray-400">No invoices yet.</p> : (
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase text-gray-400"><tr><th className="py-2">Invoice</th><th>Date</th><th>Plan</th><th className="text-right">Amount</th><th className="text-right">Status</th></tr></thead>
              <tbody className="divide-y divide-gray-800">
                {data.invoices.map((i) => (
                  <tr key={i.id}><td className="py-2 font-mono text-xs text-gray-200" title={i.description}>{i.number}</td><td>{formatDate(i.issuedAt)}</td><td className="capitalize">{i.plan}</td><td className="text-right">{formatPrice(i.amountMinor)}</td><td className="text-right text-xs font-semibold text-emerald-400">{i.status} (simulated)</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>
      </div>
    </>
  );
}

export default function BillingPage() {
  return <BillingContent />;
}
