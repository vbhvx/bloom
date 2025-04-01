import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { AppError } from "./errors";
import { RateLimitError } from "@/lib/rate-limit";

/** Account-flow endpoints return their data as the top-level JSON body (same as the existing Bloom endpoints). */
export function successResponse<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

/** Same error envelope as the rest of the API (`{ error: { message, status, details, timestamp } }`) plus a machine `code`. */
export function errorResponse(message: string, status = 400, code = "BAD_REQUEST", details?: unknown) {
  return NextResponse.json(
    { error: { message, status, code, details, timestamp: new Date().toISOString() } },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof AppError) return errorResponse(err.message, err.status, err.code, err.details);
  if (err instanceof RateLimitError) {
    const res = errorResponse(err.message, 429, "RATE_LIMITED");
    res.headers.set("Retry-After", String(err.retryAfterSeconds));
    return res;
  }
  if (err instanceof ZodError) {
    return errorResponse(
      "Validation failed",
      422,
      "VALIDATION_ERROR",
      err.errors.map((e) => ({ path: e.path.join("."), message: e.message }))
    );
  }
  // Legacy pattern used across the existing routes: an Error carrying a numeric `status`.
  const legacy = (err as { status?: number } | null)?.status;
  if (err instanceof Error && typeof legacy === "number") return errorResponse(err.message, legacy, legacy === 401 ? "UNAUTHORIZED" : "ERROR");
  console.error("API Error:", err);
  return errorResponse("An unexpected server error occurred", 500, "INTERNAL_SERVER_ERROR");
}
