import type { z } from "zod";

export type PromptDefinition<S extends z.ZodType, I> = {
  id: string;
  version: number;
  system: string;
  schema: S;
  buildPrompt: (input: I) => string;
};