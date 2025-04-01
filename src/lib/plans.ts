export type PlanKey = "free" | "plus" | "pro";
export type LimitKey = "goals" | "scenarios" | "connections" | "apiKeys";

export interface Plan {
  key: PlanKey;
  name: string;
  priceMinor: number;
  blurb: string;
  /** null means unlimited. `scenarios` is per calendar month. Plans differ by usage limits only, never by feature. */
  limits: Record<LimitKey, number | null>;
  features: string[];
}

export const PLANS: Record<PlanKey, Plan> = {
  free: {
    key: "free",
    name: "Free",
    priceMinor: 0,
    blurb: "Plan your first goals with simulated data.",
    limits: { goals: 3, scenarios: 10, connections: 1, apiKeys: 1 },
    features: ["3 active goals", "10 scenario runs a month", "1 simulated account connection", "1 API key", "Explore, compare and learn"],
  },
  plus: {
    key: "plus",
    name: "Plus",
    priceMinor: 19900,
    blurb: "For a family planning several goals at once.",
    limits: { goals: 10, scenarios: 60, connections: 3, apiKeys: 5 },
    features: ["10 active goals", "60 scenario runs a month", "3 simulated account connections", "5 API keys", "Everything in Free"],
  },
  pro: {
    key: "pro",
    name: "Pro",
    priceMinor: 49900,
    blurb: "No goal or scenario limits, plus the API for your own tools.",
    limits: { goals: null, scenarios: null, connections: 10, apiKeys: 25 },
    features: ["Unlimited active goals", "Unlimited scenario runs", "10 simulated account connections", "25 API keys", "Priority support"],
  },
};

export const PLAN_ORDER: PlanKey[] = ["free", "plus", "pro"];

export function isPlanKey(v: unknown): v is PlanKey {
  return typeof v === "string" && v in PLANS;
}

export const planOf = (key: string): Plan => (isPlanKey(key) ? PLANS[key] : PLANS.free);

export const LIMIT_LABEL: Record<LimitKey, string> = {
  goals: "active goals",
  scenarios: "scenario runs this month",
  connections: "account connections",
  apiKeys: "API keys",
};

/** Pure check used by the services and the unit tests. */
export function withinLimit(plan: PlanKey, key: LimitKey, current: number): boolean {
  const max = PLANS[plan].limits[key];
  return max === null || current < max;
}

/** Prices are in paise (INR minor units) and are simulated: nothing is ever charged. */
export const formatPrice = (minor: number) => (minor === 0 ? "₹0" : `₹${(minor / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`);
