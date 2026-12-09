import { describe, expect, it } from "vitest";
import { AiServiceError, toAiServiceError } from "./errors";

function httpError(status: number, message = "upstream detail") {
  return Object.assign(new Error(message), { status });
}

describe("toAiServiceError", () => {
  it("treats 429 as a retryable rate limit", () => {
    const error = toAiServiceError(httpError(429));
    expect(error.code).toBe("rate_limited");
    expect(error.retryable).toBe(true);
    expect(error.upstreamStatus).toBe(429);
  });

  it("treats 5xx as a retryable outage", () => {
    expect(toAiServiceError(httpError(503)).code).toBe("unavailable");
    expect(toAiServiceError(httpError(500)).retryable).toBe(true);
  });

  it("treats 408 as a retryable timeout", () => {
    const error = toAiServiceError(httpError(408));
    expect(error.code).toBe("timeout");
    expect(error.retryable).toBe(true);
  });

  it("does not retry bad keys or unknown models", () => {
    for (const status of [401, 403, 404]) {
      const error = toAiServiceError(httpError(status));
      expect(error.code).toBe("misconfigured");
      expect(error.retryable).toBe(false);
    }
  });

  it("does not retry a bad request", () => {
    const error = toAiServiceError(httpError(400));
    expect(error.code).toBe("bad_request");
    expect(error.retryable).toBe(false);
  });

  it("treats a network failure without a status as retryable", () => {
    const error = toAiServiceError(new TypeError("fetch failed"));
    expect(error.code).toBe("unavailable");
    expect(error.retryable).toBe(true);
  });

  it("treats anything else as unknown and not retryable", () => {
    const error = toAiServiceError(new Error("boom"));
    expect(error.code).toBe("unknown");
    expect(error.retryable).toBe(false);
  });

  it("passes an AiServiceError through unchanged", () => {
    const original = new AiServiceError("timeout", "slow");
    expect(toAiServiceError(original)).toBe(original);
  });

  it("keeps technical detail out of the user-facing message", () => {
    const error = toAiServiceError(httpError(429, "quota exceeded for project 123"));
    expect(error.message).not.toContain("quota");
    expect(error.detail).toContain("quota");
  });
});