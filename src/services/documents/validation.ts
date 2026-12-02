import { AppError } from "@/lib/errors";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type DocumentFileType = "pdf" | "docx" | "txt";

const EXTENSION_TO_TYPE: Record<string, DocumentFileType> = {
  ".pdf": "pdf",
  ".docx": "docx",
  ".txt": "txt",
};

const CONTENT_TYPES: Record<DocumentFileType, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};

export type PreparedUpload = {
  originalName: string;
  fileType: DocumentFileType;
  contentType: string;
  data: Buffer;
};

function sanitizeFileName(name: string): string {
  const cleaned = Array.from(name)
    .filter((ch) => ch.charCodeAt(0) >= 32 && ch !== "/" && ch !== "\\")
    .join("")
    .trim()
    .slice(0, 200);

  return cleaned || "document";
}

function getFileType(name: string): DocumentFileType | null {
  const dot = name.lastIndexOf(".");
  if (dot === -1) return null;
  return EXTENSION_TO_TYPE[name.slice(dot).toLowerCase()] ?? null;
}

function contentMatchesType(type: DocumentFileType, data: Buffer): boolean {
  switch (type) {
    case "pdf":
      return data.subarray(0, 5).toString("latin1") === "%PDF-";
    case "docx":
      return (
        data[0] === 0x50 && data[1] === 0x4b && data[2] === 0x03 && data[3] === 0x04
      );
    case "txt": {
      if (data.subarray(0, 8000).includes(0)) return false;
      try {
        new TextDecoder("utf-8", { fatal: true }).decode(data);
        return true;
      } catch {
        return false;
      }
    }
  }
}

export async function prepareUpload(file: File): Promise<PreparedUpload> {
  if (file.size === 0) {
    throw new AppError("This file is empty.");
  }

  if (file.size > MAX_UPLOAD_BYTES) {
    throw new AppError("This file is too large. The maximum size is 10 MB.", 413);
  }

  const originalName = sanitizeFileName(file.name);
  const fileType = getFileType(originalName);

  if (!fileType) {
    throw new AppError("Unsupported file type. Upload a PDF, DOCX, or TXT file.", 415);
  }

  const data = Buffer.from(await file.arrayBuffer());

  if (!contentMatchesType(fileType, data)) {
    throw new AppError("This file's contents don't match its file type.", 415);
  }

  return { originalName, fileType, contentType: CONTENT_TYPES[fileType], data };
}