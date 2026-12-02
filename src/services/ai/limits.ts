import { env } from "@/config/env";

export type InputLimits = {
  singlePassChars: number;
  sectionChars: number;
  fullQaChars: number;
};

const LIMITS: Record<"gemini" | "groq", InputLimits> = {
  gemini: { singlePassChars: 80_000, sectionChars: 30_000, fullQaChars: 100_000 },
  // Conservative: free-tier tokens-per-minute limits on Groq are often small.
  // Raise these once you have checked the limits shown in your Groq console.
  groq: { singlePassChars: 20_000, sectionChars: 10_000, fullQaChars: 20_000 },
};

export function getInputLimits(): InputLimits {
  return LIMITS[env.LLM_PROVIDER];
}