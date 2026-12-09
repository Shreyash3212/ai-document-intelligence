import { describe, expect, it } from "vitest";
import { splitForAnalysis } from "./chunking";

describe("splitForAnalysis", () => {
  it("returns nothing for empty text", () => {
    expect(splitForAnalysis("", 1000)).toEqual([]);
  });

  it("returns one section when the text fits", () => {
    expect(splitForAnalysis("short text", 1000)).toEqual(["short text"]);
  });

  it("splits text that has no natural break into sections of the maximum size", () => {
    const sections = splitForAnalysis("a".repeat(2500), 1000);

    expect(sections.map((section) => section.length)).toEqual([1000, 1000, 500]);
  });

  it("never exceeds the maximum section size", () => {
    const text = Array.from({ length: 50 }, (_, index) => `Paragraph ${index}. `.repeat(10)).join("\n\n");
    const sections = splitForAnalysis(text, 800);

    expect(sections.every((section) => section.length <= 800)).toBe(true);
    expect(sections.length).toBeGreaterThan(1);
  });
});