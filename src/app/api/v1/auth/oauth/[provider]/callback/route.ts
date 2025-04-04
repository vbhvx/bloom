import { NextRequest, NextResponse } from "next/server";
import { clientInfo, createMfaToken, getSessionCookieOptions, mfaCookieOptions } from "@/server/security/session";
import { safeEqual } from "@/lib/crypto";
import { safeNext } from "@/server/api/guard";
import { appUrl } from "@/lib/mail";
import { isProvider, loginWithOAuth, providerConfigured } from "@/server/identity/oauth";

export async function GET(req: NextRequest, { params }: { params: Promise<{ provider: string }> }) {
  const { provider } = await params;
  const fail = (code: string) => NextResponse.redirect(`${appUrl()}/login?error=${code}`);
  if (!isProvider(provider) || !providerConfigured(provider)) return fail("oauth_unavailable");

  const state = req.nextUrl.searchParams.get("state") ?? "";
  const code = req.nextUrl.searchParams.get("code") ?? "";
  const expected = req.cookies.get("bloom_oauth_state")?.value ?? "";
  if (!code || !expected || !safeEqual(state, expected)) return fail("oauth_failed");

  try {
    const next = safeNext(req.cookies.get("bloom_oauth_next")?.value) ?? "/dashboard";
    const result = await loginWithOAuth(provider, code, clientInfo(req));
    const res = NextResponse.redirect(`${appUrl()}${result.kind === "mfa" ? `/verify-otp?next=${encodeURIComponent(next)}` : next}`);
    if (result.kind === "mfa") res.cookies.set({ ...mfaCookieOptions(), value: await createMfaToken(result.userId) });
    else res.cookies.set({ ...getSessionCookieOptions(), value: result.token });
    res.cookies.set({ name: "bloom_oauth_state", value: "", path: "/api/v1/auth/oauth", maxAge: 0 });
    res.cookies.set({ name: "bloom_oauth_next", value: "", path: "/api/v1/auth/oauth", maxAge: 0 });
    return res;
  } catch (err: any) {
    return fail(err?.code === "ACCOUNT_DEACTIVATED" ? "deactivated" : "oauth_failed");
  }
}
