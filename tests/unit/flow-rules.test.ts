import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// The "rules that tie the flow together" live in server layouts. They are tested here with the session lookup mocked.
const state = vi.hoisted(() => ({ user: null as null | Record<string, unknown>, path: "/goals?x=1" }));

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
  usePathname: () => "/",
}));
vi.mock("next/headers", () => ({
  headers: async () => ({ get: (k: string) => (k === "x-pathname" ? state.path : null) }),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock("@/server/security/guard", async () => {
  return {
    getCurrentUser: async () => state.user,
    currentPath: async () => state.path,
    homeFor: (u: { onboardedAt: Date | null; isDemoUser: boolean }) => (u.onboardedAt || u.isDemoUser ? "/dashboard" : "/onboarding"),
    toClientUser: async (u: unknown) => u,
  };
});

import AppLayout from "@/app/(app)/layout";
import AuthLayout from "@/app/(auth)/layout";
import OnboardingLayout from "@/app/(onboarding)/layout";
import UnknownRoute from "@/app/[...rest]/page";
import { middleware } from "@/middleware";

const redirectOf = async (fn: () => unknown) => {
  try {
    await fn();
  } catch (e) {
    return (e as Error).message;
  }
  return null;
};
const done = { id: "u", onboardedAt: new Date(), isDemoUser: false };
const unfinished = { id: "u", onboardedAt: null, isDemoUser: false };

beforeEach(() => {
  state.user = null;
  state.path = "/goals?x=1";
});

describe("rule: logged-out user on a protected page goes to login, then back", () => {
  it("app layout sends the visitor to /login with the requested path", async () => {
    expect(await redirectOf(() => AppLayout({ children: null }))).toBe(`REDIRECT:/login?next=${encodeURIComponent("/goals?x=1")}`);
  });
  it("the edge middleware does the same cheap check from the cookie", () => {
    const res = middleware(new NextRequest("http://localhost:3000/portfolio", { headers: { host: "localhost:3000" } }));
    expect(res.status).toBe(307);
    expect(new URL(res.headers.get("location")!).searchParams.get("next")).toBe("/portfolio");
  });
  it("public pages and the static landing pages are not protected", () => {
    for (const p of ["/explore", "/pricing", "/login", "/signup", "/", "/verify-email"]) {
      expect(middleware(new NextRequest(`http://localhost:3000${p}`, { headers: { host: "localhost:3000" } })).status).toBe(200);
    }
  });
});

describe("rule: unfinished onboarding redirects every page to onboarding", () => {
  it("app layout redirects an unfinished user", async () => {
    state.user = unfinished;
    expect(await redirectOf(() => AppLayout({ children: null }))).toBe("REDIRECT:/onboarding");
  });
  it("lets a finished user and the demo investor through", async () => {
    state.user = done;
    expect(await redirectOf(() => AppLayout({ children: null }))).toBeNull();
    state.user = { ...unfinished, isDemoUser: true };
    expect(await redirectOf(() => AppLayout({ children: null }))).toBeNull();
  });
  it("the onboarding layout needs a login and bounces finished users to the dashboard", async () => {
    expect(await redirectOf(() => OnboardingLayout({ children: null }))).toMatch(/^REDIRECT:\/login\?next=/);
    state.user = done;
    expect(await redirectOf(() => OnboardingLayout({ children: null }))).toBe("REDIRECT:/dashboard");
    state.user = unfinished;
    expect(await redirectOf(() => OnboardingLayout({ children: null }))).toBeNull();
  });
});

describe("rule: logged-in user opening login or signup goes on", () => {
  it("auth layout redirects to the dashboard, or to onboarding if unfinished", async () => {
    expect(await redirectOf(() => AuthLayout({ children: null }))).toBeNull();
    state.user = done;
    expect(await redirectOf(() => AuthLayout({ children: null }))).toBe("REDIRECT:/dashboard");
    state.user = unfinished;
    expect(await redirectOf(() => AuthLayout({ children: null }))).toBe("REDIRECT:/onboarding");
  });
});

describe("rule: unknown addresses go to the dashboard (in) or login (out)", () => {
  it("redirects by login state and leaves API paths as real 404s", async () => {
    state.path = "/no-such-page";
    expect(await redirectOf(() => UnknownRoute())).toBe("REDIRECT:/login");
    state.user = done;
    expect(await redirectOf(() => UnknownRoute())).toBe("REDIRECT:/dashboard");
    state.path = "/api/v1/nothing";
    expect(await redirectOf(() => UnknownRoute())).toBe("NOT_FOUND");
  });
});
