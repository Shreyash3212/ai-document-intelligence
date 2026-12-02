import { analysisSchema, type Analysis } from "@/services/analysis/schema";
import { DOCUMENT_SAFETY_RULES, wrapDocument } from "./shared";
import type { PromptDefinition } from "./types";

const SYSTEM = `You are an expert document analyst. ${DOCUMENT_SAFETY_RULES}

Rules:
- Report only what the document states. Never invent or infer names, dates, amounts, or deadlines.
- Copy dates and amounts exactly as they are written.
- Use empty arrays when the document has nothing to report for a field.
- Write all summaries and descriptions in English.`;

export const analysisPrompt: PromptDefinition<
  typeof analysisSchema,
  { documentText: string }
> = {
  id: "analysis",
  version: 1,
  system: SYSTEM,
  schema: analysisSchema,
  buildPrompt: ({ documentText }) =>
    `Analyze the document below.\n\n${wrapDocument(documentText)}`,
};

export const analysisSectionPrompt: PromptDefinition<
  typeof analysisSchema,
  { sectionText: string; index: number; total: number }
> = {
  id: "analysis-section",
  version: 1,
  system: SYSTEM,
  schema: analysisSchema,
  buildPrompt: ({ sectionText, index, total }) =>
    `This is section ${index} of ${total} of a longer document. Analyze only this section. A later step will combine all sections.\n\n${wrapDocument(sectionText)}`,
};

export const analysisMergePrompt: PromptDefinition<
  typeof analysisSchema,
  { partials: Analysis[] }
> = {
  id: "analysis-merge",
  version: 1,
  system: SYSTEM,
  schema: analysisSchema,
  buildPrompt: ({ partials }) =>
    `The JSON array below contains analyses of consecutive sections of one document. Combine them into a single analysis of the whole document: write one summary for the entire document, keep the most important points, remove duplicates, and keep every distinct date, action item, and entity.\n\n${wrapDocument(JSON.stringify(partials))}`,
};