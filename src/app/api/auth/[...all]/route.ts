import { toNextJsHandler } from "better-auth/next-js";
import { auth } from "@/lib/auth";
import { CLIENT_IP_HEADER, getClientIp } from "@/lib/client-ip";
import { checkRateLimit } from "@/services/rate-limit";
import { RATE_LIMITS } from "@/services/rate-limit/policies";

const handler = toNextJsHandler(auth);

const LIMITED_PATHS = ["/sign-in/email", "/sign-up/email"];

// Always overwrite the header, so a client can never choose its own address.
function withTrustedClientIp(request: Request): Request {
  const headers = new Headers(request.headers);
  headers.set(CLIENT_IP_HEADER, getClientIp(request));
  return new Request(request, { headers });
}

export async function GET(request: Request) {
  return handler.GET(withTrustedClientIp(request));
}

export async function POST(request: Request) {
  const { pathname } = new URL(request.url);

  if (LIMITED_PATHS.some((path) => pathname.endsWith(path))) {
    const result = await checkRateLimit(
      RATE_LIMITS.authAttempt,
      getClientIp(request),
    );

    if (!result.allowed) {
      return Response.json(
        { error: "Too many attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(result.retryAfterSeconds) },
        },
      );
    }
  }

  return handler.POST(withTrustedClientIp(request));
}