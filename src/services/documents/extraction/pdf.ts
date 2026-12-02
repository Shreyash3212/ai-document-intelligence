import { extractText, getDocumentProxy } from "unpdf";
import { withTimeout } from "@/lib/async";
import { ExtractionError, type ExtractedText } from "./types";

const MAX_PDF_PAGES = 300;
const PARSE_TIMEOUT_MS = 30_000;

async function parsePdf(data: Buffer): Promise<ExtractedText> {
  // PDF.js rejects Node Buffers; copying into a plain Uint8Array also keeps
  // the original buffer intact if PDF.js takes ownership of the memory.
  const pdf = await getDocumentProxy(new Uint8Array(data));

  if (pdf.numPages > MAX_PDF_PAGES) {
    throw new ExtractionError(
      `This PDF has too many pages. The maximum is ${MAX_PDF_PAGES}.`,
    );
  }

  const { text, totalPages } = await extractText(pdf, { mergePages: true });
  return { text, pageCount: totalPages };
}

export async function extractPdf(data: Buffer): Promise<ExtractedText> {
  try {
    return await withTimeout(
      parsePdf(data),
      PARSE_TIMEOUT_MS,
      new ExtractionError("This PDF took too long to process."),
    );
  } catch (error) {
    if (error instanceof ExtractionError) throw error;

    if (error instanceof Error && error.name === "PasswordException") {
      throw new ExtractionError(
        "This PDF is password-protected. Remove the password and upload it again.",
        { cause: error },
      );
    }

    throw new ExtractionError(
      "Could not read this PDF. It may be corrupted.",
      { cause: error },
    );
  }
}