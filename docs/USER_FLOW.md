# Bloom user flow

Bloom follows the "Rivet" flow (landing, public pages, sign up, verification, optional two-factor, 4-step onboarding,
dashboard, sections, settings, simulated billing, security, help, lifecycle) adapted to a goal-first investing product.
This file describes what is implemented and where it differs from the reference.

**Everything investment-related stays simulated and educational.** Market fixtures, account connections, order previews
and billing are simulated; Bloom gives no personalised securities advice, and live brokerage orders and personalised advice
stay off behind the compliance gates (`/compliance`). The account flow does not touch those gates.

## Noun mapping
| Rivet | Bloom |
|---|---|
| project | goal (create a goal, run scenarios on it) |
| template / Explore | goal templates and the instrument catalog: public Explore page when signed out, in-app "Explore and compare" when signed in |
| workspace (name, region, environment) | planning figures (currency, monthly income, monthly expenses, current savings) and risk comfort |
| starter kit, deployments | dropped (no equivalent) |
| files | dropped (no file store in Bloom) |
| analytics (API requests, latency) | Portfolio (allocation and holdings, existing); API request metrics are not recorded |
| add-ons / Products | "Bank and Account Aggregator" connections (simulated sandbox); plans differ by usage limits, not by feature |
| messages / inbox | Messages: support conversations (`/messages`) |
| API key + "call the API" | API keys read the existing data endpoints (`/api/v1/goals`, `/portfolio/summary`, ...) |

## Flow
1. **Landing** `/`: static page for signed-out visitors (rewrite in `next.config.ts`, keyed on the `bloom_token` cookie). Sign up and Log in buttons; links to every public page. Signed-in visitors are redirected to `/dashboard` (or `/onboarding`).
2. **Public pages** (static HTML in `public/landing`): `/explore` (signed-out; goal templates and what is inside), `/pricing` (Free 0, Plus 199, Pro 499 rupees a month, simulated; buttons go to `/signup?plan=<key>`), `/about`, `/contact` (mailto form, nothing saved), `/docs`. Each ends with Sign up / Log in.
3. **Sign up** `/signup`: name (optional), email, password (8+ characters, not a common password), currency. A banner shows the plan chosen on Pricing. The account is created and signed in at once; a verification email is sent and does not block anything. A paid plan chosen at signup starts on that plan with a simulated card.
4. **Log in** `/login`: email and password, Forgot password, Sign up link, Google and GitHub buttons only when configured, "Open the demo investor" button. A deactivated account shows "Reactivate and log in" (login never reactivates silently). After login the user returns to the page first requested (`?next=`, same-site paths only), else the dashboard, else onboarding if unfinished.
5. **Email verification** `/verify-email?token=`: single-use link (24 h). A banner in the app lets the user resend. A verified email is required to create API keys and to turn on or receive emailed codes.
6. **Two-factor** `/verify-otp`: after a correct password when 2FA is on. Accepts an authenticator code, an emailed 6-digit code, or a recovery code. Turned on later in Security, never at signup. Failed attempts are limited to 5 per 10 minutes.
7. **OAuth**: Google and GitHub, only when `GOOGLE_CLIENT_ID/SECRET` or `GITHUB_CLIENT_ID/SECRET` are set. OAuth users are marked verified. Not exercised in tests (needs real provider credentials).
8. **Password recovery** `/forgot-password`, `/reset-password?token=`: same response whether or not the email exists; 1 h single-use link; setting a new password signs the user out everywhere.
9. **Onboarding** `/onboarding` (forced until finished): 1 Profile (name, role, organization), 2 Preferences (risk comfort, theme, email choices), 3 Initial setup (currency, monthly income, monthly expenses, current savings), 4 Launch checklist (planning figures, verify email, create first goal, run a what-if scenario, connect a simulated account, create an API key). "Finish onboarding" goes to the dashboard. Progress is saved on the server; steps open one at a time and finishing needs step 3.
10. **Dashboard** `/dashboard`: existing goals and portfolio overview plus unread notifications and open conversations, active goals and scenario runs, quick actions (New goal, Browse instruments, Create an API key, Get help), the Get started checklist, plan usage meters and recent activity.
11. **Sections**: Overview, Goals and Planning, Learn, Explore and Compare, Portfolio, Bank and AA, AI Assistant, Regulatory Gates (all existing), plus Notifications, Messages, Profile (details, connected accounts, activity history). Account links sit in the user menu in the top bar.
12. **Account**: Settings (planning figures, language, time zone, currency, theme, email choices, deactivate/delete), Billing (plan, upgrade/downgrade, cancel or resume at period end, cards, invoices; **simulated**), Security (authenticator app + recovery codes, emailed codes, change password, sessions with revoke, API keys), Help and Support (searchable articles, ticket form that opens a Messages thread).
13. **Lifecycle**: Logout revokes the session and returns to `/login`. Deactivation (password) signs out everywhere, stops API keys, keeps data. Deletion (password) removes the account and everything it owns permanently, no grace period.

## Rules
| Rule | Where it is enforced |
|---|---|
| Logged-out user on a protected page goes to login, then back | `src/middleware.ts` (cookie test) and `src/app/(app)/layout.tsx` (real session check), `?next=` |
| Unfinished onboarding redirects every page to `/onboarding` | `(app)/layout.tsx`; the demo investor is exempt |
| Logged-in user on login/signup/recovery goes on | `(auth)/layout.tsx` |
| Unknown addresses go to dashboard (in) or login (out) | `src/app/[...rest]/page.tsx`; unknown `/api/*` stays a 404 |
| API keys and emailed codes need a verified email | `requireVerifiedEmail` in `server/identity/service.ts` (key creation, enabling and sending codes); key requests also re-check at use |
| Destructive actions need the password | deactivate, delete, turn off 2FA, regenerate recovery codes, change password (`confirmIdentity`) |

## Plans and limits (usage only, never feature gates)
| | Free | Plus (199 rupees) | Pro (499 rupees) |
|---|---|---|---|
| Active goals | 3 | 10 | unlimited |
| Scenario runs per month (a goal's initial plan counts as one) | 10 | 60 | unlimited |
| Simulated account connections | 1 | 3 | 10 |
| API keys | 1 | 5 | 25 |

Limits are enforced when creating goals (`POST /api/v1/goals`), running scenarios (`POST /api/v1/goals/:id/scenarios`),
starting connections (`POST /api/v1/connections/:id/start`) and creating keys. Downgrades are refused while usage exceeds
the lower plan's limits. The demo investor is not limited. Invoices and cards are simulated records: card numbers are
checked (Luhn) and discarded, only brand, last four and expiry are stored.

## Data model (additive)
`prisma/schema.prisma` gains columns on `users` (verification, status, plan, theme, timezone, occupation, organization,
email choices, onboarding step and date, TOTP, emailed codes) and new tables `auth_tokens`, `recovery_codes`,
`user_sessions`, `api_keys`, `oauth_identities`, `subscriptions`, `payment_cards`, `invoices`, `support_threads`,
`support_messages`, `activity_events`, `dev_emails`. The existing `notifications` table is reused as is. Nothing is dropped
or altered destructively.

Bloom uses `prisma db push` (no migrations folder). For an existing database, `prisma/account_flow.sql` is the reviewable
SQL for the same change, followed by a backfill: existing users count as email-verified and as having finished onboarding,
and get a Free subscription row. Existing session cookies (no session id) stop working, so everyone logs in once after the
upgrade. Run the SQL once, or run `prisma db push` and then only the backfill statements at the bottom of the file.

## Security notes
- Passwords: bcrypt. Verification, reset and code tokens, recovery codes and API keys are stored only as peppered SHA-256 hashes; the authenticator secret is AES-256-GCM encrypted. The pepper and encryption key derive from `JWT_SECRET` (required in production), so rotating it signs everyone out and disables stored authenticators.
- Sessions are server-side rows referenced by a signed token in the `bloom_token` cookie (HttpOnly, SameSite=Lax, Secure in production), so they can be listed and revoked. Deactivation, password reset and password change revoke them. The `token` returned by login also works as a Bearer token for existing API clients.
- CSRF: SameSite=Lax plus an Origin check on state-changing `/api` calls (middleware); Bearer calls are exempt.
- Rate limits (login by IP and email, signup, forgot, reset, 2FA, resend, support, password confirmations) are in process memory. That fits one instance; use a shared store before running several instances or serverless functions.
- Login and forgot-password do not reveal whether an email exists. Signup does say an email is taken (needed for a usable form).
- Mail: no provider is configured, so mail is logged and kept in `dev_emails` outside production (or when `MAIL_DEV_OUTBOX=1`); read it at `/dev/mail`. Nothing is sent.
- Billing is simulated: no payment provider is called.

## Deviations from the reference
- Top-level routes (`/dashboard`, ...) instead of `/app/`.
- The in-app pages (Learn, Compliance, Explore and Compare, Portfolio, ...) were reachable without a login before (some showed empty data); they now need one. `/explore` stays public for signed-out visitors as the static Explore page, so the instrument catalog is only browsable in-app after login.
- Existing `POST /api/v1/auth/register` accepts `name` as optional now (it was required) and `preferredCurrency`/income fields as before. Its response still returns `token` and `user`.
- No Files, Analytics request log, Products add-ons, starter kits or deployments (see mapping).
- Theme is saved to the account but the interface is dark only.
- Onboarding step 4 shows the checklist read-only; it is actionable on the dashboard.
- No authenticator QR image: the setup key and an `otpauth://` link are shown.
- No browser (Playwright) tests: Bloom had no e2e setup. The flow and rules are covered by the integration tests (route handlers against a real database) and unit tests (middleware, layouts, limits, crypto, TOTP).
- `Reset Demo` shows only for the demo investor.

## Running the tests
`npm test` runs unit tests and the integration tests. Integration tests need a database: set `TEST_DATABASE_URL`. The account-flow suite refuses to run unless the database host is local.

```bash
createdb bloom_flow_scratch
export DATABASE_URL=postgresql://localhost:5432/bloom_flow_scratch
export TEST_DATABASE_URL=$DATABASE_URL
npx prisma db push
npx tsx prisma/seed.ts        # the existing assistant test needs the seeded knowledge chunks
npm test
npx tsc --noEmit
npm run build
```
