import { z } from "zod";
import { auth } from "@/lib/auth";
import { getDocumentForUser } from "@/services/documents/queries";
import { getStorage } from "@/services/storage";

const CONTENT_TYPES = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain; charset=utf-8",
} as const;

function jsonError(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function encodeFileName(name: string): string {
  return encodeURIComponent(name).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (!session) {
    return jsonError("You need to log in to download documents.", 401);
  }

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return jsonError("Invalid document id.", 400);
  }

  const document = await getDocumentForUser(session.user.id, id);
  if (!document) {
    return jsonError("Document not found.", 404);
  }

  try {
    const data = await getStorage().get(document.storageKey);

    return new Response(new Uint8Array(data), {
      headers: {
        "Content-Type": CONTENT_TYPES[document.fileType],
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeFileName(document.originalName)}`,
        "Content-Length": String(data.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    console.error("Document download failed", { documentId: id, error });
    return jsonError("This file could not be retrieved.", 404);
  }
}