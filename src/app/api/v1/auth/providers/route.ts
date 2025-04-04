import { successResponse } from "@/server/api/response";
import { enabledProviders } from "@/server/identity/oauth";

/** Which "Continue with" buttons the login and signup pages should show. Empty unless credentials are configured. */
export async function GET() {
  return successResponse({ providers: enabledProviders() });
}
