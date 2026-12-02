import { z } from "zod";

export const ANALYSIS_LIMITS = {
  keyPoints: 10,
  importantInformation: 10,
  importantDates: 20,
  actionItems: 20,
  entities: 30,
  keywords: 12,
} as const;

const importantDateSchema = z.object({
  date: z.string().describe("The date exactly as written in the document."),
  description: z.string().describe("What happens or is due on this date."),
  isDeadline: z.boolean().describe("True if this date is a deadline."),
});

const actionItemSchema = z.object({
  task: z.string().describe("The task that someone needs to do."),
  owner: z
    .string()
    .nullable()
    .describe("Who is responsible, or null if the document does not say."),
  dueDate: z
    .string()
    .nullable()
    .describe("When it is due, as written, or null if the document does not say."),
});

const entitySchema = z.object({
  name: z.string().describe("The name or value, exactly as written."),
  type: z
    .enum(["person", "organization", "location", "amount", "other"])
    .describe("Use amount for money values, quantities, or percentages."),
  context: z
    .string()
    .describe("A short phrase explaining its role or meaning in the document."),
});

export const analysisSchema = z.object({
  summary: z
    .string()
    .describe("An executive summary of the document in 3 to 5 sentences."),
  keyPoints: z
    .array(z.string())
    .describe(`The most important points. At most ${ANALYSIS_LIMITS.keyPoints}.`),
  importantInformation: z
    .array(z.string())
    .describe(
      `Other facts a reader should not miss, such as conditions, risks, or requirements. At most ${ANALYSIS_LIMITS.importantInformation}.`,
    ),
  importantDates: z
    .array(importantDateSchema)
    .describe(`Dates mentioned in the document. At most ${ANALYSIS_LIMITS.importantDates}.`),
  actionItems: z
    .array(actionItemSchema)
    .describe(`Tasks the document asks someone to do. At most ${ANALYSIS_LIMITS.actionItems}.`),
  entities: z
    .array(entitySchema)
    .describe(
      `People, organizations, locations, and amounts. At most ${ANALYSIS_LIMITS.entities}.`,
    ),
  keywords: z
    .array(z.string())
    .describe(`Keywords or short phrases. At most ${ANALYSIS_LIMITS.keywords}.`),
});

export type Analysis = z.infer<typeof analysisSchema>;
export type AnalysisEntity = Analysis["entities"][number];

export function capAnalysis(analysis: Analysis): Analysis {
  return {
    ...analysis,
    keyPoints: analysis.keyPoints.slice(0, ANALYSIS_LIMITS.keyPoints),
    importantInformation: analysis.importantInformation.slice(
      0,
      ANALYSIS_LIMITS.importantInformation,
    ),
    importantDates: analysis.importantDates.slice(0, ANALYSIS_LIMITS.importantDates),
    actionItems: analysis.actionItems.slice(0, ANALYSIS_LIMITS.actionItems),
    entities: analysis.entities.slice(0, ANALYSIS_LIMITS.entities),
    keywords: analysis.keywords.slice(0, ANALYSIS_LIMITS.keywords),
  };
}