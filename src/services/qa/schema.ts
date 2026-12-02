import { z } from "zod";

export const qaSchema = z.object({
  found: z
    .boolean()
    .describe("True only if the document contains the information needed to answer."),
  answer: z
    .string()
    .describe(
      "The answer, or a short statement that the information was not found in the document.",
    ),
  evidence: z
    .array(z.string())
    .describe(
      "Up to 3 short verbatim quotes from the document that support the answer. Empty when found is false.",
    ),
});

export type QaResult = z.infer<typeof qaSchema>;