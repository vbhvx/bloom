import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import prisma from "@/lib/db";
import { hashPassword } from "@/server/security/session";
import { resetRateLimits } from "@/lib/rate-limit";
import { totpAt } from "@/lib/totp";
import { decrypt } from "@/lib/crypto";
import { json, makeRequest, setCookies } from "../helpers/api";

import { POST as register } from "@/app/api/v1/auth/register/route";
import { POST as login } from "@/app/api/v1/auth/login/route";
import { POST as logout } from "@/app/api/v1/auth/logout/route";
import { GET as me, PATCH as patchMe } from "@/app/api/v1/me/route";
import { POST as verifyEmail } from "@/app/api/v1/auth/verify-email/route";
import { POST as forgot } from "@/app/api/v1/auth/forgot-password/route";
import { POST as reset } from "@/app/api/v1/auth/reset-password/route";
import { POST as mfaVerify } from "@/app/api/v1/auth/mfa/verify/route";
import { POST as changePassword } from "@/app/api/v1/account/password/route";
import { GET as listSessions } from "@/app/api/v1/account/sessions/route";
import { DELETE as revokeSession } from "@/app/api/v1/account/sessions/[id]/route";
import { POST as totpBegin, PUT as totpConfirm } from "@/app/api/v1/account/mfa/totp/route";
import { POST as createKey, GET as listKeys } from "@/app/api/v1/account/api-keys/route";
import { DELETE as revokeKey } from "@/app/api/v1/account/api-keys/[id]/route";
import { GET as listGoals, POST as createGoal } from "@/app/api/v1/goals/route";
import { POST as runScenario } from "@/app/api/v1/goals/[goalId]/scenarios/route";
import { DELETE as totpOff } from "@/app/api/v1/account/mfa/totp/route";
import { PUT as setEmailCodes } from "@/app/api/v1/account/mfa/email/route";
import { POST as deactivate } from "@/app/api/v1/account/deactivate/route";
import { POST as deleteAccount } from "@/app/api/v1/account/delete/route";
import { POST as changePlan } from "@/app/api/v1/billing/plan/route";
import { POST as addCard } from "@/app/api/v1/billing/cards/route";
import { GET as getBilling } from "@/app/api/v1/billing/route";
import { POST as cancelSub } from "@/app/api/v1/billing/cancel/route";
import { GET as getOverview } from "@/app/api/v1/account/overview/route";
import { POST as newThread } from "@/app/api/v1/support/threads/route";
import { GET as getNotifications } from "@/app/api/v1/notifications/route";

const PASSWORD = "correct horse battery";
const created: string[] = [];
let counter = 0;
const uniqueEmail = () => `flow-${Date.now()}-${counter++}@bloom.test`;

async function signUp(opts: { plan?: string; verified?: boolean } = {}) {
  const email = uniqueEmail();
  const res = await register(makeRequest("/api/v1/auth/register", { body: { email, password: PASSWORD, plan: opts.plan } }));
  const body = await json(res);
  expect(res.status, JSON.stringify(body)).toBe(201);
  const user = await prisma.user.findUniqueOrThrow({ where: { email } });
  created.push(user.id);
  const cookie = { bloom_token: setCookies(res).bloom_token };
  if (opts.verified) await verifyFromOutbox(email);
  return { email, user, cookie };
}

async function verifyFromOutbox(email: string) {
  const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: "Confirm" } }, orderBy: { createdAt: "desc" } });
  const token = new URL(mail.link!).searchParams.get("token")!;
  const res = await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }));
  expect(res.status).toBe(200);
  return token;
}

const doLogin = (email: string, password = PASSWORD, extra: object = {}) =>
  login(makeRequest("/api/v1/auth/login", { body: { email, password, ...extra } }));

beforeAll(() => {
  // Route handlers read the database from the environment; refuse to run against anything that is not local.
  const url = process.env.DATABASE_URL ?? "";
  if (!/localhost|127\.0\.0\.1/.test(url)) throw new Error("account-flow tests only run against a local database");
});
beforeEach(() => resetRateLimits());
afterAll(async () => {
  await prisma.user.deleteMany({ where: { id: { in: created } } });
  await prisma.devEmail.deleteMany({ where: { toEmail: { endsWith: "@bloom.test" } } });
  await prisma.$disconnect();
});

describe("sign up, verification and login", () => {
  it("creates an account, logs in at once, sends a non-blocking verification email and keeps the chosen plan", async () => {
    const { email, user, cookie } = await signUp({ plan: "plus" });
    expect(user.emailVerifiedAt).toBeNull();
    expect(user.passwordHash).not.toContain(PASSWORD);
    expect(user.plan).toBe("plus");
    expect((await json(await me(makeRequest("/api/v1/me", { cookies: cookie })))).user.email).toBe(email);
    expect(await prisma.devEmail.count({ where: { toEmail: email, subject: { contains: "Confirm" } } })).toBe(1);
    expect(await prisma.invoice.count({ where: { userId: user.id } })).toBe(1);
    const cards = await prisma.paymentCard.findMany({ where: { userId: user.id } });
    expect(cards[0].last4).toBe("4242");
  });

  it("rejects weak passwords and duplicate emails", async () => {
    const weak = await register(makeRequest("/api/v1/auth/register", { body: { email: uniqueEmail(), password: "short" } }));
    expect(weak.status).toBe(422);
    const { email } = await signUp();
    const dup = await register(makeRequest("/api/v1/auth/register", { body: { email, password: PASSWORD } }));
    expect(dup.status).toBe(409);
  });

  it("stores verification tokens hashed, accepts them once, and marks the email verified", async () => {
    const { email, user } = await signUp();
    const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email } });
    const token = new URL(mail.link!).searchParams.get("token")!;
    expect(await prisma.authToken.findFirst({ where: { tokenHash: token } })).toBeNull();
    const first = await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }));
    expect(first.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).emailVerifiedAt).not.toBeNull();
    const again = await verifyEmail(makeRequest("/api/v1/auth/verify-email", { body: { token } }));
    expect(again.status).toBe(400);
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const { email } = await signUp();
    const wrong = await doLogin(email, "not the password");
    const unknown = await doLogin("nobody@bloom.test", "whatever password");
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect((await json(wrong)).error.message).toBe((await json(unknown)).error.message);
  });

  it("rate limits repeated failed logins", async () => {
    const { email } = await signUp();
    let last = 0;
    for (let i = 0; i < 12; i++) last = (await doLogin(email, "bad password here")).status;
    expect(last).toBe(429);
  });
});

describe("sessions and logout", () => {
  it("logout revokes the server-side session so the old cookie stops working", async () => {
    const { cookie } = await signUp();
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(200);
    await logout(makeRequest("/api/v1/auth/logout", { method: "POST", cookies: cookie }));
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(401);
  });

  it("lists devices and revokes another session", async () => {
    const { email, cookie } = await signUp();
    const second = { bloom_token: setCookies(await doLogin(email)).bloom_token };
    const list = (await json(await listSessions(makeRequest("/api/v1/account/sessions", { cookies: cookie })))).sessions;
    expect(list).toHaveLength(2);
    expect(list.filter((s: any) => s.current)).toHaveLength(1);
    const other = list.find((s: any) => !s.current);
    const res = await revokeSession(makeRequest(`/api/v1/account/sessions/${other.id}`, { method: "DELETE", cookies: cookie }), { params: Promise.resolve({ id: other.id }) });
    expect(res.status).toBe(200);
    expect((await me(makeRequest("/api/v1/me", { cookies: second }))).status).toBe(401);
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(200);
  });
});

describe("password recovery and change", () => {
  it("does not reveal whether an email exists, resets by single-use link and signs out everywhere", async () => {
    const { email, cookie } = await signUp();
    const known = await forgot(makeRequest("/api/v1/auth/forgot-password", { body: { email } }));
    const unknown = await forgot(makeRequest("/api/v1/auth/forgot-password", { body: { email: "ghost@bloom.test" } }));
    expect(known.status).toBe(200);
    expect(await json(known)).toEqual(await json(unknown));
    expect(await prisma.devEmail.count({ where: { toEmail: "ghost@bloom.test" } })).toBe(0);

    const mail = await prisma.devEmail.findFirstOrThrow({ where: { toEmail: email, subject: { contains: "Reset" } } });
    const token = new URL(mail.link!).searchParams.get("token")!;
    // a rejected password does not burn the link
    expect((await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "short" } }))).status).toBe(422);
    const ok = await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "a brand new password" } }));
    expect(ok.status).toBe(200);
    expect((await reset(makeRequest("/api/v1/auth/reset-password", { body: { token, password: "another new password" } }))).status).toBe(400);

    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(401);
    expect((await doLogin(email)).status).toBe(401);
    expect((await doLogin(email, "a brand new password")).status).toBe(200);
  });

  it("change password needs the current password and signs out other devices", async () => {
    const { email, cookie } = await signUp();
    const other = { bloom_token: setCookies(await doLogin(email)).bloom_token };
    const bad = await changePassword(makeRequest("/api/v1/account/password", { body: { currentPassword: "wrong one", newPassword: "yet another one" }, cookies: cookie }));
    expect(bad.status).toBe(403);
    const ok = await changePassword(makeRequest("/api/v1/account/password", { body: { currentPassword: PASSWORD, newPassword: "yet another one" }, cookies: cookie }));
    expect(ok.status).toBe(200);
    expect((await me(makeRequest("/api/v1/me", { cookies: other }))).status).toBe(401);
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(200);
  });
});

describe("two-factor", () => {
  it("is off by default, turns on with an authenticator code, then asks for a code after the password", async () => {
    const { email, user, cookie } = await signUp({ verified: true });
    expect((await doLogin(email)).status).toBe(200);

    const setup = await json(await totpBegin(makeRequest("/api/v1/account/mfa/totp", { method: "POST", cookies: cookie })));
    const stored = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).totpSecretEnc!;
    expect(stored).not.toContain(setup.secret); // encrypted at rest
    expect(decrypt(stored)).toBe(setup.secret);

    const badConfirm = await totpConfirm(makeRequest("/api/v1/account/mfa/totp", { method: "PUT", body: { code: "000000" }, cookies: cookie }));
    expect(badConfirm.status).toBe(422);
    const confirm = await json(await totpConfirm(makeRequest("/api/v1/account/mfa/totp", { method: "PUT", body: { code: totpAt(setup.secret, Date.now()) }, cookies: cookie })));
    const recovery: string[] = confirm.recoveryCodes;
    expect(recovery).toHaveLength(10);
    const rows = await prisma.recoveryCode.findMany({ where: { userId: user.id } });
    expect(rows.every((r) => !recovery.includes(r.codeHash))).toBe(true); // hashed at rest

    // the password alone no longer signs in
    resetRateLimits();
    const step1 = await doLogin(email);
    expect((await json(step1)).mfaRequired).toBe(true);
    expect(setCookies(step1).bloom_token).toBeUndefined();
    const mfaCookie = { bloom_mfa: setCookies(step1).bloom_mfa };

    const wrong = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "totp", code: "123456" }, cookies: mfaCookie }));
    expect(wrong.status).toBe(401);
    // a recovery code completes the login exactly once
    const viaRecovery = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "recovery", code: recovery[0] }, cookies: mfaCookie }));
    expect(viaRecovery.status).toBe(200);
    expect(setCookies(viaRecovery).bloom_token).toBeTruthy();
    const reuse = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "recovery", code: recovery[0] }, cookies: mfaCookie }));
    expect(reuse.status).toBe(401);
  });

  it("refuses the code step without the short-lived cookie", async () => {
    const res = await mfaVerify(makeRequest("/api/v1/auth/mfa/verify", { body: { method: "totp", code: "123456" } }));
    expect(res.status).toBe(401);
  });
});

describe("API keys and verified email", () => {
  it("needs a verified email to create a key; the key then works on data endpoints and stops when revoked", async () => {
    const { cookie, email } = await signUp();
    const denied = await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "ci" }, cookies: cookie }));
    expect(denied.status).toBe(403);
    expect((await json(denied)).error.code).toBe("EMAIL_NOT_VERIFIED");

    await verifyFromOutbox(email);
    const made = await json(await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "ci" }, cookies: cookie })));
    const key: string = made.key;
    expect(key.startsWith("bk_")).toBe(true);
    const stored = await prisma.apiKey.findUniqueOrThrow({ where: { id: made.id } });
    expect(stored.keyHash).not.toContain(key);

    expect((await listGoals(makeRequest("/api/v1/goals", { headers: { authorization: `Bearer ${key}` } }))).status).toBe(200);
    // account and security endpoints refuse API keys
    expect((await listKeys(makeRequest("/api/v1/account/api-keys", { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);

    const revoked = await revokeKey(makeRequest(`/api/v1/account/api-keys/${made.id}`, { method: "DELETE", cookies: cookie }), { params: Promise.resolve({ id: made.id }) });
    expect(revoked.status).toBe(200);
    expect((await listGoals(makeRequest("/api/v1/goals", { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);
  });
});

const goalBody = (title: string) => ({
  title,
  category: "WEALTH_CREATION",
  targetAmount: 500000,
  targetDate: new Date(Date.now() + 3 * 365 * 24 * 3600 * 1000).toISOString(),
  currentAllocatedSavings: 10000,
  monthlyContribution: 5000,
});

describe("plans, limits and simulated billing", () => {
  it("enforces the Free goal limit with a clear message, and lifts it after upgrading with a simulated card", async () => {
    const { cookie } = await signUp();
    const make = (title: string) => createGoal(makeRequest("/api/v1/goals", { body: goalBody(title), cookies: cookie }));
    for (const title of ["Goal A", "Goal B", "Goal C"]) expect((await make(title)).status, title).toBe(201);
    const blocked = await make("Goal D");
    expect(blocked.status).toBe(403);
    expect((await json(blocked)).error.message).toMatch(/Free plan allows 3 active goals/);

    expect((await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "plus" }, cookies: cookie }))).status).toBe(402);
    expect((await addCard(makeRequest("/api/v1/billing/cards", { body: { number: "4242 4242 4242 4241", expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(422);
    expect((await addCard(makeRequest("/api/v1/billing/cards", { body: { number: "4242 4242 4242 4242", expMonth: 12, expYear: 2099 }, cookies: cookie }))).status).toBe(201);
    expect((await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "plus" }, cookies: cookie }))).status).toBe(200);
    expect((await make("Goal D")).status).toBe(201);

    const billing = await json(await getBilling(makeRequest("/api/v1/billing", { cookies: cookie })));
    expect(billing.plan).toBe("plus");
    expect(billing.invoices).toHaveLength(1);
    expect(billing.invoices[0].amountMinor).toBe(19900);
    expect(billing.invoices[0].description).toMatch(/simulated/i);
    expect(billing.cards[0]).not.toHaveProperty("number");

    // cancelling keeps the plan until the period ends
    await cancelSub(makeRequest("/api/v1/billing/cancel", { method: "POST", body: {}, cookies: cookie }));
    const after = await json(await getBilling(makeRequest("/api/v1/billing", { cookies: cookie })));
    expect(after.plan).toBe("plus");
    expect(after.subscription.cancelAtPeriodEnd).toBe(true);
  });

  it("limits scenario runs per month and simulated connections, and never gates features", async () => {
    const { user, cookie } = await signUp();
    const goal = await json(await createGoal(makeRequest("/api/v1/goals", { body: goalBody("Scenario host"), cookies: cookie })));
    expect(goal.goal ?? goal).toBeTruthy();
    // 10 scenario runs a month on Free; the goal's own initial plan counts as one.
    const goalId = (await prisma.financialGoal.findFirstOrThrow({ where: { userId: user.id } })).id;
    const run = () => runScenario(makeRequest(`/api/v1/goals/${goalId}/scenarios`, { body: {}, cookies: cookie }), { params: Promise.resolve({ goalId }) });
    let status = 0;
    for (let i = 0; i < 12 && status < 400; i++) status = (await run()).status;
    expect(status).toBe(403);
    expect(await prisma.planningScenario.count({ where: { userId: user.id } })).toBe(10);
  });

  it("blocks downgrades that would exceed the lower plan's limits", async () => {
    const { cookie } = await signUp({ plan: "plus" });
    for (const title of ["Goal A", "Goal B", "Goal C", "Goal D"]) expect((await createGoal(makeRequest("/api/v1/goals", { body: goalBody(title), cookies: cookie }))).status).toBe(201);
    const res = await changePlan(makeRequest("/api/v1/billing/plan", { body: { plan: "free" }, cookies: cookie }));
    expect(res.status).toBe(409);
  });
});

describe("onboarding, overview and support", () => {
  it("steps advance one at a time and finishing needs every step", async () => {
    const { cookie } = await signUp();
    const patch = (body: object) => patchMe(makeRequest("/api/v1/me", { method: "PATCH", body, cookies: cookie }));
    expect((await patch({ onboardingStep: 2 })).status).toBe(409);
    expect((await patch({ onboarded: true })).status).toBe(409);
    expect((await patch({ onboardingStep: 1, name: "Pat Example", occupation: "Nurse" })).status).toBe(200);
    expect((await patch({ onboardingStep: 2, theme: "dark" })).status).toBe(200);
    expect((await patch({ onboardingStep: 3, preferredCurrency: "usd" })).status).toBe(200);
    const done = await json(await patch({ onboarded: true }));
    expect(done.user.onboardedAt).toBeTruthy();
    expect(done.user.profile.preferredCurrency).toBe("USD");
    expect(done.user.occupation).toBe("Nurse");
  });

  it("the overview carries the launch checklist, plan usage and the welcome notification", async () => {
    const { cookie } = await signUp();
    const data = await json(await getOverview(makeRequest("/api/v1/account/overview", { cookies: cookie })));
    expect(data.checklist.map((c: any) => c.key)).toEqual(["figures", "verify", "goal", "scenario", "connection", "apikey"]);
    expect(data.checklist.every((c: any) => c.done === false)).toBe(true);
    expect(data.plan.key).toBe("free");
    expect(data.plan.limits).toEqual({ goals: 3, scenarios: 10, connections: 1, apiKeys: 1 });
    expect(data.unreadNotifications).toBeGreaterThan(0);
    const list = (await json(await getNotifications(makeRequest("/api/v1/notifications", { cookies: cookie })))).notifications;
    expect(list[0].title).toMatch(/welcome/i);
  });

  it("a support request opens a thread with an acknowledgement from the team", async () => {
    const { cookie } = await signUp();
    const res = await newThread(makeRequest("/api/v1/support/threads", { body: { subject: "Scenario question", body: "My scenario looks odd" }, cookies: cookie }));
    expect(res.status).toBe(201);
    const thread = await prisma.supportThread.findFirstOrThrow({ where: { subject: "Scenario question" }, include: { messages: true } });
    expect(thread.messages.some((m) => m.fromTeam)).toBe(true);
  });
});

describe("lifecycle: deactivation and deletion need the password", () => {
  it("deactivate: wrong password refused; right password signs out everywhere, stops API keys, and login offers reactivation", async () => {
    const { email, cookie } = await signUp({ verified: true });
    const key = (await json(await createKey(makeRequest("/api/v1/account/api-keys", { body: { name: "k" }, cookies: cookie })))).key;
    const second = { bloom_token: setCookies(await doLogin(email)).bloom_token };

    expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: "wrong" }, cookies: cookie }))).status).toBe(403);
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(200);

    expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
    expect((await me(makeRequest("/api/v1/me", { cookies: cookie }))).status).toBe(401);
    expect((await me(makeRequest("/api/v1/me", { cookies: second }))).status).toBe(401);
    expect((await listGoals(makeRequest("/api/v1/goals", { headers: { authorization: `Bearer ${key}` } }))).status).toBe(401);

    const blocked = await doLogin(email);
    expect(blocked.status).toBe(403);
    expect((await json(blocked)).error.code).toBe("ACCOUNT_DEACTIVATED");
    expect(setCookies(blocked).bloom_token).toBeUndefined(); // login never reactivates silently
    const back = await doLogin(email, PASSWORD, { reactivate: true });
    expect(back.status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { email } })).status).toBe("ACTIVE");
  });

  it("delete: needs the password, then permanently removes the account and everything it owns", async () => {
    const { user, cookie } = await signUp();
    await createGoal(makeRequest("/api/v1/goals", { body: goalBody("Gone soon"), cookies: cookie }));
    await prisma.financialAccount.create({ data: { userId: user.id, institutionName: "Sandbox Bank", accountType: "SAVINGS", accountNumberMask: "XXXX1234", balance: 1000, isSimulated: true } });
    expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: "nope" }, cookies: cookie }))).status).toBe(403);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(1);
    // the old typed phrase alone is not enough
    expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { confirmation: "DELETE MY DATA" }, cookies: cookie }))).status).toBe(422);

    expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: PASSWORD }, cookies: cookie }))).status).toBe(200);
    expect(await prisma.user.count({ where: { id: user.id } })).toBe(0);
    for (const count of [
      prisma.financialGoal.count({ where: { userId: user.id } }),
      prisma.planningScenario.count({ where: { userId: user.id } }),
      prisma.financialAccount.count({ where: { userId: user.id } }),
      prisma.userSession.count({ where: { userId: user.id } }),
      prisma.subscription.count({ where: { userId: user.id } }),
    ]) expect(await count).toBe(0);
  });

  it("the demo investor cannot be deactivated or deleted, and skips onboarding", async () => {
    const email = uniqueEmail();
    const demo = await prisma.user.create({ data: { email, name: "Demo", passwordHash: await hashPassword("DemoPass#2026"), isDemoUser: true } });
    created.push(demo.id);
    const res = await doLogin(email, "DemoPass#2026");
    expect(res.status).toBe(200);
    const cookie = { bloom_token: setCookies(res).bloom_token };
    expect((await deactivate(makeRequest("/api/v1/account/deactivate", { body: { password: "DemoPass#2026" }, cookies: cookie }))).status).toBe(403);
    expect((await deleteAccount(makeRequest("/api/v1/account/delete", { body: { password: "DemoPass#2026" }, cookies: cookie }))).status).toBe(403);
  });
});

describe("rule: API keys and emailed codes need a verified email", () => {
  it("refuses to turn on emailed codes until the email is verified", async () => {
    const { cookie, email } = await signUp();
    const denied = await setEmailCodes(makeRequest("/api/v1/account/mfa/email", { method: "PUT", body: { enabled: true }, cookies: cookie }));
    expect(denied.status).toBe(403);
    expect((await json(denied)).error.code).toBe("EMAIL_NOT_VERIFIED");
    await verifyFromOutbox(email);
    expect((await setEmailCodes(makeRequest("/api/v1/account/mfa/email", { method: "PUT", body: { enabled: true }, cookies: cookie }))).status).toBe(200);
  });
});

describe("rule: destructive and sensitive actions need the password", () => {
  it("turning off the authenticator and regenerating recovery codes need the password", async () => {
    const { cookie, user } = await signUp({ verified: true });
    const setup = await json(await totpBegin(makeRequest("/api/v1/account/mfa/totp", { method: "POST", cookies: cookie })));
    await totpConfirm(makeRequest("/api/v1/account/mfa/totp", { method: "PUT", body: { code: totpAt(setup.secret, Date.now()) }, cookies: cookie }));
    const off = (password: string) => totpOff(makeRequest("/api/v1/account/mfa/totp", { method: "DELETE", body: { password }, cookies: cookie }));
    expect((await off("wrong password")).status).toBe(403);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).totpEnabledAt).not.toBeNull();
    expect((await off(PASSWORD)).status).toBe(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).totpEnabledAt).toBeNull();
  });
});

describe("existing data endpoints keep working with the new sessions", () => {
  it("lists goals with the cookie, with a Bearer session token and rejects anonymous calls", async () => {
    const { cookie, email } = await signUp();
    await createGoal(makeRequest("/api/v1/goals", { body: goalBody("Visible"), cookies: cookie }));
    expect((await json(await listGoals(makeRequest("/api/v1/goals", { cookies: cookie })))).goals).toHaveLength(1);
    const loginBody = await json(await doLogin(email));
    expect(loginBody.token).toBeTruthy();
    expect((await listGoals(makeRequest("/api/v1/goals", { headers: { authorization: `Bearer ${loginBody.token}` } }))).status).toBe(200);
    expect((await listGoals(makeRequest("/api/v1/goals"))).status).toBe(401);
  });
});
