import path from "node:path";
import { env } from "@/config/env";
import { LocalStorage } from "./local-storage";
import { S3Storage } from "./s3-storage";
import type { StorageProvider } from "./types";

let provider: StorageProvider | undefined;

export function getStorage(): StorageProvider {
  if (provider) return provider;

  if (env.STORAGE_PROVIDER === "s3") {
    if (!env.AWS_S3_BUCKET || !env.AWS_REGION) {
      throw new Error("S3 storage is not configured");
    }
    provider = new S3Storage(env.AWS_S3_BUCKET, env.AWS_REGION);
  } else {
    provider = new LocalStorage(path.join(process.cwd(), "storage", "uploads"));
  }

  return provider;
}