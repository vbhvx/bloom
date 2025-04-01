export interface HelpArticle {
  id: string;
  title: string;
  category: "Getting started" | "Goals and scenarios" | "Investments (simulated)" | "Account and security" | "Billing";
  body: string;
}

export const HELP_ARTICLES: HelpArticle[] = [
  { id: "first-goal", category: "Getting started", title: "Create your first goal", body: "Open Goals, choose New goal, and enter a title, a target amount, a target date and what you can put in each month. Bloom saves an initial plan right away and shows the monthly amount you would need, adjusted for inflation." },
  { id: "planning-figures", category: "Getting started", title: "Set your planning figures", body: "Open Settings and enter your monthly income, monthly expenses, current savings and risk comfort. Goals and scenarios start from these numbers. They stay on your account and are never shared." },
  { id: "simulation", category: "Getting started", title: "What is simulated in Bloom?", body: "Bloom is an educational planning tool. Market data fixtures, account connections and orders are simulated, billing is simulated, and nothing here is personalised investment advice. Live brokerage orders and personalised advice are switched off by compliance gates." },
  { id: "scenarios", category: "Goals and scenarios", title: "Run a what-if scenario", body: "Open a goal and run a scenario. Change the expected return, inflation or the monthly amount and Bloom recalculates the baseline, favourable and adverse outcomes with deterministic arithmetic. Scenario runs count toward your plan's monthly limit." },
  { id: "sip", category: "Goals and scenarios", title: "How the monthly amount is calculated", body: "Bloom uses the future value of a series of monthly contributions plus your current savings, with a return rate you can change and an inflation rate applied to the target. The same inputs always give the same result." },
  { id: "compare", category: "Investments (simulated)", title: "Compare instruments", body: "Open Explore and pick two to five instruments to compare costs, risk level, lock-in and taxes. The comparison is educational: it does not say which one you should buy." },
  { id: "connections", category: "Investments (simulated)", title: "Connect a simulated account", body: "Open Bank and Account Aggregator and start a connection. In this build it runs against a sandbox: no real bank is contacted, and you can revoke the consent at any time." },
  { id: "orders", category: "Investments (simulated)", title: "Order previews", body: "A preview shows the fees and taxes an order would carry. Orders are sandbox only. Live order execution stays disabled until the regulatory gates are cleared." },
  { id: "verify-email", category: "Account and security", title: "Verify your email", body: "Use the link in the verification email, or choose Resend verification in the banner. A verified email is needed to create API keys and to use emailed codes." },
  { id: "2fa", category: "Account and security", title: "Turn on two-factor authentication", body: "Open Security. Add the setup key to an authenticator app, enter the 6-digit code to confirm, and save the recovery codes shown once. You can also use emailed codes once your email is verified." },
  { id: "recovery", category: "Account and security", title: "Lost your authenticator?", body: "On the two-factor screen choose Recovery code and enter one of the codes you saved. Each code works once. You can create a new set in Security with your password." },
  { id: "forgot", category: "Account and security", title: "Reset a forgotten password", body: "Choose Forgot password on the login page and enter your email. The reset link works once for an hour, and setting a new password signs you out on every device." },
  { id: "api-keys", category: "Account and security", title: "Use an API key", body: "Create a key in Security, then send Authorization: Bearer <key> with calls to /api/v1 data endpoints such as /goals and /portfolio/summary. Keys are shown once and stored only as a hash. Revoke them any time." },
  { id: "deactivate", category: "Account and security", title: "Deactivate or delete your account", body: "Deactivating signs you out everywhere and pauses API keys; your data is kept and you can reactivate when you log in. Deleting permanently removes your account, goals, scenarios, connections and keys. Both need your password." },
  { id: "plans", category: "Billing", title: "Plans and limits", body: "Free, Plus and Pro differ in how many active goals, monthly scenario runs, account connections and API keys you can have. Every feature is on every plan. Billing is simulated: no money moves." },
  { id: "cancel", category: "Billing", title: "Cancel or change your plan", body: "Open Billing. Upgrades apply immediately. Cancelling keeps the plan until the end of the period, then moves you to Free; you can resume before then. Downgrades are refused while your usage is above the lower plan's limits." },
];

export function searchArticles(query: string): HelpArticle[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return HELP_ARTICLES;
  return HELP_ARTICLES.filter((a) => {
    const text = `${a.title} ${a.category} ${a.body}`.toLowerCase();
    return terms.every((t) => text.includes(t));
  });
}
