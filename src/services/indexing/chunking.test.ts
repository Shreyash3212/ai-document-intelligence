import { describe, expect, it } from "vitest";
import { splitIntoChunks } from "./chunking";

describe("splitIntoChunks", () => {
  it("returns nothing for empty or whitespace-only text", () => {
    expect(splitIntoChunks("")).toEqual([]);
    expect(splitIntoChunks("   \n\n  ")).toEqual([]);
  });

  it("returns one chunk for short text", () => {
    expect(splitIntoChunks("hello")).toEqual([
      { content: "hello", start: 0, end: 5 },
    ]);
  });

  it("splits long text into overlapping chunks that cover everything", () => {
    const text = "a".repeat(5000);
    const chunks = splitIntoChunks(text);

    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((chunk) => chunk.content.length <= 1200)).toBe(true);
    expect(chunks[0].start).toBe(0);
    expect(chunks.at(-1)?.end).toBe(5000);

    for (let index = 1; index < chunks.length; index++) {
      expect(chunks[index].start).toBeGreaterThan(chunks[index - 1].start);
      expect(chunks[index].start).toBeLessThan(chunks[index - 1].end);
    }
  });

  it("prefers to break at a paragraph boundary", () => {
    const text = `${"x".repeat(700)}\n\n${"y".repeat(1000)}`;
    expect(splitIntoChunks(text)[0].content).toBe("x".repeat(700));
  });
});