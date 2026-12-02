import "server-only";
import type { z } from "zod";
import { env } from "@/config/env";
import { runPrompt as runGeminiPrompt } from "@/services/gemini";
import type { PromptDefinition } from "@/services/gemini/prompts/types";
import { runGroqPrompt } from "@/services/groq";

export { AiServiceError, EMBEDDING_MODEL, embedTexts } from "@/services/gemini";
export { getInputLimits } from "./limits";

export function runPrompt<S extends z.ZodType, I>(
  definition: PromptDefinition<S, I>,
  input: I,
): Promise<z.output<S>> {
  return env.LLM_PROVIDER === "groq"
    ? runGroqPrompt(definition, input)
    : runGeminiPrompt(definition, input);
}

export function getTextModelLabel(): string {
  return env.LLM_PROVIDER === "groq"
    ? `groq:${env.GROQ_MODEL}`
    : `gemini:${env.GEMINI_MODEL}`;
}