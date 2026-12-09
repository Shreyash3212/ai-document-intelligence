import { describe, expect, it } from "vitest";
import { verifyEvidence } from "./evidence";

const document = "The monthly fee is 4,500 USD, payable by the 5th. It’s non-refundable.";

describe("verifyEvidence", () => {
  it("keeps a quote that appears in the document, ignoring case and spacing", () => {
    expect(verifyEvidence(document, ["the monthly   FEE is 4,500 usd"])).toEqual([
      "the monthly   FEE is 4,500 usd",
    ]);
  });

  it("drops a made-up quote", () => {
    expect(verifyEvidence(document, ["The fee is waived for students"])).toEqual([]);
  });

  it("treats curly and straight quotes as the same", () => {
    expect(verifyEvidence(document, ["It's non-refundable"])).toEqual([
      "It's non-refundable",
    ]);
  });

  it("drops quotes that are too short", () => {
    expect(verifyEvidence(document, ["fee"])).toEqual([]);
  });

  it("drops quotes that are too long, even if they are in the document", () => {
    const long = "word ".repeat(100);
    expect(verifyEvidence(long, [long.trim()])).toEqual([]);
  });

  it("returns at most three quotes", () => {
    const text = "alpha one. bravo two. charlie three. delta four. echo five.";
    const quotes = ["alpha one", "bravo two", "charlie three", "delta four", "echo five"];
    expect(verifyEvidence(text, quotes)).toHaveLength(3);
  });
});