import {
  index,
  integer,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth-schema";

export const documentStatus = pgEnum("document_status", [
  "uploaded",
  "processing",
  "processed",
  "failed",
]);

export const documentType = pgEnum("document_type", ["pdf", "docx", "txt"]);

export const documentIndexStatus = pgEnum("document_index_status", [
  "pending",
  "indexing",
  "indexed",
  "failed",
]);

export const documents = pgTable(
  "documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    originalName: text("original_name").notNull(),
    fileType: documentType("file_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    status: documentStatus("status").notNull().default("uploaded"),
    errorMessage: text("error_message"),
    extractedText: text("extracted_text"),
    charCount: integer("char_count"),
    pageCount: integer("page_count"),
    indexStatus: documentIndexStatus("index_status").notNull().default("pending"),
    indexError: text("index_error"),
    chunkCount: integer("chunk_count"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("documents_user_created_idx").on(table.userId, table.createdAt),
  ],
);