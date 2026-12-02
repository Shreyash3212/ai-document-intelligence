import { AppError } from "@/lib/errors";
import {
  getDocumentForUser,
  getExtractedTextForUser,
} from "@/services/documents/queries";
import {
  AiServiceError,
  getInputLimits,
  getTextModelLabel,
  runPrompt,
} from "@/services/ai";
import {
  analysisMergePrompt,
  analysisPrompt,
  analysisSectionPrompt,
} from "@/services/gemini/prompts/analysis";
import { splitForAnalysis } from "./chunking";
import { capAnalysis, type Analysis } from "./schema";
import { claimAnalysis, failAnalysis, saveAnalysis } from "./state";

const MAX_SECTIONS = 10;

async function analyzeText(text: string) {
  const { singlePassChars, sectionChars } = getInputLimits();

  if (text.length <= singlePassChars) {
    const analysis = await runPrompt(analysisPrompt, { documentText: text });
    return { analysis, chunkCount: 1, analyzedChars: text.length };
  }

  const sections = splitForAnalysis(text, sectionChars).slice(0, MAX_SECTIONS);
  const partials: Analysis[] = [];

  for (const [index, sectionText] of sections.entries()) {
    partials.push(
      await runPrompt(analysisSectionPrompt, {
        sectionText,
        index: index + 1,
        total: sections.length,
      }),
    );
  }

  const analysis = await runPrompt(analysisMergePrompt, { partials });
  const analyzedChars = sections.reduce((sum, section) => sum + section.length, 0);

  return { analysis, chunkCount: sections.length, analyzedChars };
}

export async function prepareAnalysis(
  userId: string,
  documentId: string,
): Promise<() => Promise<void>> {
  const text = await getExtractedTextForUser(userId, documentId);

  if (!text) {
    const existing = await getDocumentForUser(userId, documentId);

    if (!existing) {
      throw new AppError("Document not found.", 404);
    }

    throw new AppError(
      "Extract this document's text before analyzing it.",
      409,
    );
  }

  const claimed = await claimAnalysis(userId, documentId);
  if (!claimed) {
    throw new AppError(
      "This document has already been analyzed or is being analyzed.",
      409,
    );
  }

  return async () => {
    const startedAt = performance.now();

    try {
      const result = await analyzeText(text);

      await saveAnalysis(userId, documentId, {
        analysis: capAnalysis(result.analysis),
        model: getTextModelLabel(),
        promptVersion: `${analysisPrompt.id}@v${analysisPrompt.version}`,
        chunkCount: result.chunkCount,
        analyzedChars: result.analyzedChars,
        totalChars: text.length,
      });

      console.info("Document analysis completed", {
        documentId,
        chunkCount: result.chunkCount,
        analyzedChars: result.analyzedChars,
        totalChars: text.length,
        durationMs: Math.round(performance.now() - startedAt),
      });
    } catch (error) {
      const message =
        error instanceof AppError
          ? error.message
          : "Analysis failed. Please try again.";

      console.error("Document analysis failed", {
        documentId,
        error:
          error instanceof AiServiceError
            ? { code: error.code, detail: error.detail.slice(0, 200) }
            : error,
      });

      await failAnalysis(userId, documentId, message).catch((saveError) => {
        console.error("Could not record analysis failure", {
          documentId,
          saveError,
        });
      });
    }
  };
}