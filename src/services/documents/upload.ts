import { randomUUID } from "node:crypto";
import { db } from "@/db";
import { documents } from "@/db/schema";
import { getStorage } from "@/services/storage";
import { prepareUpload } from "./validation";

export async function uploadDocument(userId: string, file: File) {
  const upload = await prepareUpload(file);
  const storageKey = `${userId}/${randomUUID()}.${upload.fileType}`;
  const storage = getStorage();

  await storage.put(storageKey, upload.data, upload.contentType);

  try {
    const [document] = await db
      .insert(documents)
      .values({
        userId,
        originalName: upload.originalName,
        fileType: upload.fileType,
        sizeBytes: upload.data.length,
        storageKey,
        status: "uploaded",
      })
      .returning({
        id: documents.id,
        originalName: documents.originalName,
        fileType: documents.fileType,
        sizeBytes: documents.sizeBytes,
        status: documents.status,
        createdAt: documents.createdAt,
      });

    return document;
  } catch (error) {
    await storage.delete(storageKey).catch(() => undefined);
    throw error;
  }
}