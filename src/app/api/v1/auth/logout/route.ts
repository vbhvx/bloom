import { NextResponse } from "next/server";

// Ends a browser session by clearing the cookie set at login and registration.
export async function POST() {
  const response = NextResponse.json({ success: true });
  response.cookies.set("bloom_token", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
