import { env } from "@/config/env";

export function isTrustedOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(env.APP_URL).origin;
}