import type { DocumentFileType } from "../validation";
import { extractDocx } from "./docx";
import { normalizeText } from "./normalize";
import { extractPdf } from "./pdf";
import { extractTxt } from "./txt";
import { ExtractionError, type ExtractedText } from "./types";

export const MAX_TEXT_CHARS = 2_000_000;
const MIN_PDF_CHARS = 20;

async function extractRaw(
  data: Buffer,
  fileType: DocumentFileType,
): Promise<ExtractedText> {
  switch (fileType) {
    case "pdf":
      return extractPdf(data);
    case "docx":
      return extractDocx(data);
    case "txt":
      return extractTxt(data);
  }
}

export async function extractDocumentText(
  data: Buffer,
  fileType: DocumentFileType,
): Promise<ExtractedText> {
  const raw = await extractRaw(data, fileType);
  const text = normalizeText(raw.text);

  if (fileType === "pdf" && text.length < MIN_PDF_CHARS) {
    throw new ExtractionError(
      "No readable text was found. This PDF may be scanned or image-only, which isn't supported yet.",
    );
  }

  if (text.length === 0) {
    throw new ExtractionError("This document contains no text.");
  }

  if (text.length > MAX_TEXT_CHARS) {
    throw new ExtractionError(
      "This document contains too much text to process right now.",
    );
  }

  return { text, pageCount: raw.pageCount };
}