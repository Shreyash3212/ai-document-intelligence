export const CLIENT_IP_HEADER = "x-app-client-ip";

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");

  if (forwarded) {
    const parts = forwarded
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    const last = parts.at(-1);

    if (last) return last;
  }

  return request.headers.get("x-real-ip") ?? "unknown";
}