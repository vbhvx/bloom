const DEV_FALLBACK_SECRET = "bloom-super-secret-jwt-signing-key-32charsmin-2026";

/** The one place the signing secret is read. The fallback only applies outside production (dev and tests). */
export function signingSecretString(): string {
  const secret = process.env.JWT_SECRET;
  if (secret) return secret;
  if (process.env.NODE_ENV === "production") throw new Error("JWT_SECRET must be set in production");
  return DEV_FALLBACK_SECRET;
}
