import { NextRequest } from "next/server";
import { hashPassword as hashPw, getSessionFromRequest } from "./session";

/**
 * Thin compatibility layer used by the existing data routes.
 * Authentication is now backed by server-side sessions (revocable) and API keys; see ./session.ts.
 */
export interface AuthUserPayload {
  userId: string;
  email: string;
  role: "USER" | "ADMIN";
  isDemoUser: boolean;
  /** Session row id (cookie / Bearer session token). Absent for API-key calls. */
  sid?: string;
  via?: "cookie" | "apikey";
}

export const hashPassword = hashPw;

/** Browser cookie, Bearer session token, or Bearer `bk_...` API key. Null when unauthenticated. */
export async function getAuthenticatedUser(req: NextRequest): Promise<AuthUserPayload | null> {
  const s = await getSessionFromRequest(req);
  if (!s) return null;
  return { userId: s.userId, email: s.email, role: s.role, isDemoUser: s.isDemoUser, sid: s.sid, via: s.via };
}

export async function requireAuth(req: NextRequest): Promise<AuthUserPayload> {
  const user = await getAuthenticatedUser(req);
  if (!user) {
    const err = new Error("Authentication required");
    (err as unknown as { status: number }).status = 401;
    throw err;
  }
  return user;
}
