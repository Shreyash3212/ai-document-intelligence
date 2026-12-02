import { extractRawText } from "mammoth";
import { ExtractionError, type ExtractedText } from "./types";

export async function extractDocx(data: Buffer): Promise<ExtractedText> {
  try {
    const result = await extractRawText({ buffer: data });
    return { text: result.value, pageCount: null };
  } catch (error) {
    throw new ExtractionError(
      "Could not read this Word document. It may be corrupted or not a valid .docx file.",
      { cause: error },
    );
  }
}