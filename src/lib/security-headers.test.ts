import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  securityHeaderRules,
} from "./security-headers";

function headersFor(isDevelopment: boolean, source: string) {
  const rule = securityHeaderRules(isDevelopment).find(
    (candidate) => candidate.source === source,
  );
  return new Map(rule?.headers.map(({ key, value }) => [key, value]));
}

describe("buildContentSecurityPolicy", () => {
  it("locks down framing, plugins, base tags and form targets in production", () => {
    const policy = buildContentSecurityPolicy(false);

    expect(policy).toContain("default-src 'self'");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("base-uri 'self'");
    expect(policy).toContain("form-action 'self'");
  });

  it("allows no eval and only same-origin connections in production", () => {
    const policy = buildContentSecurityPolicy(false);

    expect(policy).not.toContain("unsafe-eval");
    expect(policy).toContain("connect-src 'self'");
    expect(policy).not.toContain("ws:");
  });

  it("allows eval and WebSockets in development only", () => {
    const policy = buildContentSecurityPolicy(true);

    expect(policy).toContain("'unsafe-eval'");
    expect(policy).toContain("ws:");
  });
});

describe("securityHeaderRules", () => {
  it("sends the standard hardening headers on every route", () => {
    const headers = headersFor(false, "/(.*)");

    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Permissions-Policy")).toContain("camera=()");
    expect(headers.get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(headers.get("Content-Security-Policy")).toContain("frame-ancestors 'none'");
  });

  it("sends HSTS in production but not in development", () => {
    expect(headersFor(false, "/(.*)").get("Strict-Transport-Security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(headersFor(true, "/(.*)").has("Strict-Transport-Security")).toBe(false);
  });

  it("never lets API responses be cached", () => {
    expect(headersFor(false, "/api/:path*").get("Cache-Control")).toBe("no-store");
  });
});