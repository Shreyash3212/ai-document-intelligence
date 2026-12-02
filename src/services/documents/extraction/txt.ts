import type { ExtractedText } from "./types";

export function extractTxt(data: Buffer): ExtractedText {
  return { text: data.toString("utf8"), pageCount: null };
}