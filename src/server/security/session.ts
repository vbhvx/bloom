import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { NextRequest } from "next/server";
import prisma from "@/lib/db";
import { hashToken } from "@/lib/crypto";
import { UserStatus } from "@prisma/client";
import { signingSecretString } from "./secret";

const signingKey = () => new TextEncoder().encode(signingSecretString());

export const SESSION_COOKIE_NAME = "bloom_token";
export const MFA_COOKIE_NAME = "bloom_mfa";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 days
const MFA_WINDOW_SECONDS = 60 * 10; // time allowed to finish two-factor after the password
export const API_KEY_PREFIX = "bk_";

export interface SessionPayload {
  userId: string;
  email: string;
  name: string;
  role: "USER" | "ADMIN";
  isDemoUser: boolean;
  /** Server-side session row id; absent when the caller authenticated with an API key. */
  sid?: string;
  via?: "cookie" | "apikey";
  [key: string]: unknown;
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export interface ClientInfo {
  userAgent?: string | null;
  ip?: string | null;
}

export function clientInfo(req: Request): ClientInfo {
  return {
    userAgent: req.headers.get("user-agent")?.slice(0, 300) ?? null,
    ip: req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || null,
  };
}

/** Creates the server-side session row and the signed cookie value that points at it. */
export async function createSession(
  user: { id: string; email: string; name: string; role: "USER" | "ADMIN"; isDemoUser: boolean },
  info: ClientInfo = {}
): Promise<string> {
  const row = await prisma.userSession.create({
    data: {
      userId: user.id,
      userAgent: info.userAgent ?? null,
      ip: info.ip ?? null,
      expiresAt: new Date(Date.now() + SESSION_DURATION_SECONDS * 1000),
    },
  });
  return new SignJWT({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    isDemoUser: user.isDemoUser,
    sid: row.id,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(signingKey());
}

async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    const p = payload as unknown as SessionPayload;
    if (!p.userId || !p.sid || p.purpose) return null;
    const row = await prisma.userSession.findUnique({
      where: { id: p.sid },
      select: { userId: true, revokedAt: true, expiresAt: true, lastSeenAt: true, user: { select: { status: true } } },
    });
    if (!row || row.userId !== p.userId || row.revokedAt || row.expiresAt < new Date()) return null;
    if (row.user.status !== UserStatus.ACTIVE) return null;
    if (Date.now() - row.lastSeenAt.getTime() > 5 * 60_000) {
      await prisma.userSession.update({ where: { id: p.sid }, data: { lastSeenAt: new Date() } }).catch(() => undefined);
    }
    return { ...p, via: "cookie" };
  } catch {
    return null;
  }
}

/** API keys act as their owner on the data endpoints. They stop working when revoked or the account is not active. */
async function verifyApiKey(raw: string): Promise<SessionPayload | null> {
  const key = await prisma.apiKey.findUnique({
    where: { keyHash: hashToken(raw) },
    include: { user: true },
  });
  if (!key || key.revokedAt || key.user.status !== UserStatus.ACTIVE || !key.user.emailVerifiedAt) return null;
  if (!key.lastUsedAt || Date.now() - key.lastUsedAt.getTime() > 60_000) {
    await prisma.apiKey.update({ where: { id: key.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  const u = key.user;
  return { userId: u.id, email: u.email, name: u.name, role: u.role, isDemoUser: u.isDemoUser, via: "apikey" };
}

/** Server components and layouts: the session behind the request's cookie, or null. */
export async function getSession(): Promise<SessionPayload | null> {
  try {
    const { cookies } = await import("next/headers");
    const token = (await cookies()).get(SESSION_COOKIE_NAME)?.value;
    return token ? await verifySessionToken(token) : null;
  } catch {
    return null;
  }
}

/**
 * Authenticates an API request. Browser calls use the session cookie. Data endpoints also accept
 * `Authorization: Bearer pk_...`; account and security endpoints pass `{ allowApiKey: false }`.
 */
export async function getSessionFromRequest(
  req: NextRequest,
  opts: { allowApiKey?: boolean } = {}
): Promise<SessionPayload | null> {
  const bearer = req.headers.get("authorization")?.match(/^Bearer\s+(\S+)$/i)?.[1];
  if (bearer?.startsWith(API_KEY_PREFIX)) return opts.allowApiKey === false ? null : verifyApiKey(bearer);
  // A Bearer session token (the `token` returned by login) works like the cookie.
  const token = bearer ?? req.cookies.get(SESSION_COOKIE_NAME)?.value;
  return token ? verifySessionToken(token) : null;
}

export function getSessionCookieOptions() {
  return {
    name: SESSION_COOKIE_NAME,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  };
}

/** Short-lived cookie that proves the password step passed while two-factor is still pending. */
export async function createMfaToken(userId: string): Promise<string> {
  return new SignJWT({ userId, purpose: "mfa" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MFA_WINDOW_SECONDS}s`)
    .sign(signingKey());
}

export async function readMfaToken(token: string | undefined): Promise<string | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, signingKey(), { algorithms: ["HS256"] });
    return payload.purpose === "mfa" && typeof payload.userId === "string" ? payload.userId : null;
  } catch {
    return null;
  }
}

export const mfaCookieOptions = () => ({
  name: MFA_COOKIE_NAME,
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/api/v1/auth",
  maxAge: MFA_WINDOW_SECONDS,
});
