import { describe, expect, it } from "vitest";
import { normalizeText } from "./normalize";

describe("normalizeText", () => {
  it("removes a byte order mark", () => {
    expect(normalizeText("\uFEFFHello")).toBe("Hello");
  });

  it("turns Windows and old Mac line endings into newlines", () => {
    expect(normalizeText("a\r\nb\rc")).toBe("a\nb\nc");
  });

  it("removes NUL and other control characters, which Postgres rejects", () => {
    expect(normalizeText("a\u0000b\fc")).toBe("abc");
  });

  it("collapses runs of blank lines to one blank line", () => {
    expect(normalizeText("a\n\n\n\nb")).toBe("a\n\nb");
  });

  it("removes trailing spaces before a newline", () => {
    expect(normalizeText("a  \nb")).toBe("a\nb");
  });

  it("trims the whole text", () => {
    expect(normalizeText("  hi  ")).toBe("hi");
  });

  it("returns an empty string for whitespace only", () => {
    expect(normalizeText(" \n\t\n ")).toBe("");
  });
});