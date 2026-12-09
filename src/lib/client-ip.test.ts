import { describe, expect, it } from "vitest";
import { getClientIp } from "./client-ip";

function requestWith(headers: Record<string, string>) {
  return new Request("https://example.com/", { headers });
}

describe("getClientIp", () => {
  it("uses the only forwarded address", () => {
    expect(getClientIp(requestWith({ "x-forwarded-for": "203.0.113.5" }))).toBe(
      "203.0.113.5",
    );
  });

  it("uses the LAST address, which the load balancer appends and a client cannot forge", () => {
    expect(
      getClientIp(requestWith({ "x-forwarded-for": "1.2.3.4, 203.0.113.5" })),
    ).toBe("203.0.113.5");
  });

  it("ignores spaces and empty entries", () => {
    expect(
      getClientIp(requestWith({ "x-forwarded-for": " 1.2.3.4 ,, 203.0.113.5 " })),
    ).toBe("203.0.113.5");
  });

  it("falls back to x-real-ip", () => {
    expect(getClientIp(requestWith({ "x-real-ip": "198.51.100.1" }))).toBe(
      "198.51.100.1",
    );
  });

  it("returns unknown when no address header exists", () => {
    expect(getClientIp(requestWith({}))).toBe("unknown");
  });
});